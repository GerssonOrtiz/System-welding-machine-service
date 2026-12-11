import { after, NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'
import { WorkflowEngine } from '@/lib/workflow/engine'
import { mailer } from '@/lib/mail/mailer'
import {
  updateStatusSchema,
  informeODPSchema,
  aprobacionVentasSchema,
  solicitudRepuestosSchema,
  culminadoODPSchema,
  coordinacionClienteSchema,
} from '@/lib/validations/equipment.schema'
import type { ApprovedPartItem, PartsStatus } from '@/types/equipment'
import { isAuthorizedLoadTestBypass } from '@/lib/security/load-test'
import { hasPdfSignature, isWithinSizeLimit } from '@/lib/security/input'
import { syncTechnicianInterventions } from '@/lib/services/technician-interventions'

// Estados que disparan correos específicos (en minúsculas para comparación)
const ESTADO_INFORME_ODP            = 'pendiente de aprobación'
const ESTADO_APROBACION_VENTAS      = 'aprobado'
const ESTADO_ESPERA_REPUESTO        = 'en espera de repuesto'
const ESTADO_COORDINACION_CLIENTE   = 'coordinación con el cliente'
const MAX_PDF_ATTACHMENT_BYTES = 10 * 1024 * 1024
const MAX_MULTIPART_BODY_BYTES = 32 * 1024 * 1024

function sanitizeAttachmentFilename(name: string, fallback: string): string {
  const safe = name
    .replaceAll('/', '_')
    .replaceAll('\\', '_')
    .replaceAll('"', '_')
    .replace(/[\x00-\x1f\x7f]/g, '_')
    .slice(0, 120)
  return safe || fallback
}

// 'Servicio culminado' es el estado canónico; 'listo para entrega' se mantiene
// por retrocompatibilidad con registros antiguos en la BD.
function isCulminadoODP(stateName: string): boolean {
  return stateName === 'servicio culminado' || stateName === 'listo para entrega'
}

function calcPartsStatus(parts: ApprovedPartItem[]): PartsStatus {
  const physicalParts = (parts || []).filter((p) => p.tipo !== 'SERVICIO')
  if (physicalParts.length === 0) return 'SIN_REPUESTOS'
  const totalSolicitado = physicalParts.reduce((acc, p) => acc + (p.cantidad_solicitada ?? 1), 0)
  const totalEntregado  = physicalParts.reduce((acc, p) => acc + (p.cantidad_entregada ?? 0), 0)
  if (totalEntregado <= 0)               return 'SIN_REPUESTOS'
  if (totalEntregado >= totalSolicitado) return 'COMPLETO'
  return 'PARCIAL'
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: equipmentId } = await params
    const authResult = await requireAuth('username, role, is_active')
    if (!authResult.ok) return authResult.error
    const { supabase, profile } = authResult.ctx

    // 3. Detectar si viene como FormData (informe ODP con PDF) o JSON
    const contentType = request.headers.get('content-type') ?? ''
    const isFormData = contentType.includes('multipart/form-data')

    // ── Parseo del body ──────────────────────────────────────────────────────
    let rawBody: Record<string, any> = {}
    let pdfBuffer: Buffer | null = null
    let pdfFilename = 'informe.pdf'
    let serviceReportBuffer: Buffer | null = null
    let serviceReportFilename = 'informe_servicio.pdf'
    let vrdBuffer: Buffer | null = null
    let vrdFilename = 'certificado_vrd.pdf'

    if (isFormData) {
      const declaredLength = request.headers.get('content-length')
      if (declaredLength && !isWithinSizeLimit(Number(declaredLength), MAX_MULTIPART_BODY_BYTES)) {
        return NextResponse.json({ success: false, error: 'La solicitud excede el tamaño máximo permitido.' }, { status: 413 })
      }
      const formData = await request.formData()
      formData.forEach((value, key) => {
        if (key !== 'pdf' && key !== 'service_report_file' && key !== 'vrd_file') rawBody[key] = value
      })
      // Parsear campos JSON que vienen como string en FormData
      if (typeof rawBody.new_status_id === 'string') rawBody.new_status_id = parseInt(rawBody.new_status_id, 10)
      if (typeof rawBody.assigned_technician_ids === 'string') {
        try {
          rawBody.assigned_technician_ids = JSON.parse(rawBody.assigned_technician_ids)
        } catch {
          rawBody.assigned_technician_ids = []
        }
      }
      const attachmentValues = [formData.get('pdf'), formData.get('service_report_file'), formData.get('vrd_file')]
      if (attachmentValues.some((value) => value !== null && typeof value === 'string')) {
        return NextResponse.json({ success: false, error: 'Los adjuntos deben ser archivos PDF.' }, { status: 400 })
      }
      const uploadedFiles = attachmentValues.filter((value): value is File => value instanceof File)
      if (uploadedFiles.some((file) => !isWithinSizeLimit(file.size, MAX_PDF_ATTACHMENT_BYTES))) {
        return NextResponse.json({ success: false, error: 'Cada PDF debe pesar como máximo 10 MB.' }, { status: 413 })
      }
      if (uploadedFiles.some((file) => file.type && file.type !== 'application/pdf')) {
        return NextResponse.json({ success: false, error: 'Solo se permiten adjuntos PDF.' }, { status: 415 })
      }
      if (uploadedFiles.reduce((sum, file) => sum + file.size, 0) > MAX_MULTIPART_BODY_BYTES) {
        return NextResponse.json({ success: false, error: 'El total de adjuntos excede el tamaño máximo permitido.' }, { status: 413 })
      }
      const pdfFile = formData.get('pdf') as File | null
      if (pdfFile) {
        pdfBuffer = Buffer.from(await pdfFile.arrayBuffer())
        if (!hasPdfSignature(pdfBuffer)) return NextResponse.json({ success: false, error: 'El informe adjunto no tiene contenido PDF válido.' }, { status: 400 })
        pdfFilename = sanitizeAttachmentFilename(pdfFile.name, 'informe.pdf')
      }
      const sReportFile = formData.get('service_report_file') as File | null
      if (sReportFile) {
        serviceReportBuffer = Buffer.from(await sReportFile.arrayBuffer())
        if (!hasPdfSignature(serviceReportBuffer)) return NextResponse.json({ success: false, error: 'El informe de servicio adjunto no tiene contenido PDF válido.' }, { status: 400 })
        serviceReportFilename = sanitizeAttachmentFilename(sReportFile.name, 'informe_servicio.pdf')
      }
      const vrdFile = formData.get('vrd_file') as File | null
      if (vrdFile) {
        vrdBuffer = Buffer.from(await vrdFile.arrayBuffer())
        if (!hasPdfSignature(vrdBuffer)) return NextResponse.json({ success: false, error: 'El certificado adjunto no tiene contenido PDF válido.' }, { status: 400 })
        vrdFilename = sanitizeAttachmentFilename(vrdFile.name, 'certificado_vrd.pdf')
      }
    } else {
      rawBody = await request.json()
    }

    // 4. Parseo base — siempre necesitamos new_status_id
    const baseSchema = updateStatusSchema.pick({ new_status_id: true })
    const baseParsed = baseSchema.safeParse(rawBody)
    if (!baseParsed.success) {
      return NextResponse.json({ success: false, error: 'ID de estado inválido' }, { status: 400 })
    }
    const { new_status_id } = baseParsed.data
    const rawExpectedStatusId = rawBody.expected_status_id
    const clientExpectedStatusId =
      typeof rawExpectedStatusId === 'number'
        ? rawExpectedStatusId
        : typeof rawExpectedStatusId === 'string' && rawExpectedStatusId.trim() !== ''
          ? parseInt(rawExpectedStatusId, 10)
          : null

    // 5. Obtener datos del equipo + estado actual y configuración cacheada de workflow en paralelo
    const [eqRes, workflowConfig] = await Promise.all([
      supabase
        .from('equipment_records')
        .select('current_status_id, fr_number, client_name, brand, model, serial_number, email_thread_id, email_thread_subject, approved_parts, workflow_states:current_status_id (name, is_terminal)')
        .eq('id', equipmentId)
        .single(),
      WorkflowEngine.getConfig(supabase),
    ])

    const { data: equipment, error: eqError } = eqRes

    if (eqError) {
      // PGRST116 es el código de PostgREST para "JSON object requested, multiple (or no) rows returned"
      if (eqError.code === 'PGRST116' || !equipment) {
        return NextResponse.json({ success: false, error: 'Equipo no encontrado' }, { status: 404 })
      }
      console.error('[POST update-status] Error fetching equipment:', eqError)
      return NextResponse.json({ success: false, error: 'Error al consultar el equipo en la base de datos' }, { status: 500 })
    }

    if (!equipment) {
      return NextResponse.json({ success: false, error: 'Equipo no encontrado' }, { status: 404 })
    }
    const eq = equipment as any

    // OCC: validar snapshot enviado por el cliente (si viene) y capturar estado actual
    if (
      clientExpectedStatusId !== null &&
      Number.isFinite(clientExpectedStatusId) &&
      eq.current_status_id !== clientExpectedStatusId
    ) {
      return NextResponse.json(
        { success: false, error: 'Conflicto de concurrencia: el estado del equipo fue modificado por otro usuario. Recargue la página e intente de nuevo.' },
        { status: 409 }
      )
    }
    const expectedStatusId = eq.current_status_id

    // 6. Verificar terminal (desde join o configuración cacheada)
    const currentStateFromConfig = workflowConfig.states.find((s) => s.id === eq.current_status_id)
    const isTerminal = eq.workflow_states?.is_terminal ?? currentStateFromConfig?.is_terminal ?? false
    if (isTerminal) {
      return NextResponse.json(
        { success: false, error: 'El equipo ya está en estado terminal y no puede avanzar' },
        { status: 422 }
      )
    }

    // 7. Estado anterior y destino
    const previousStateName = eq.workflow_states?.name ?? currentStateFromConfig?.name ?? null
    const targetState = workflowConfig.states.find((s) => s.id === new_status_id)
    if (!targetState) {
      return NextResponse.json({ success: false, error: 'Estado destino no existe' }, { status: 404 })
    }
    const targetName: string = targetState.name
    const targetNameLower = targetName.trim().toLowerCase()

    // 8. Validar transición
    const validation = await WorkflowEngine.validateTransition(eq.current_status_id, new_status_id, profile.role, supabase)
    if (!validation.isValid) {
      return NextResponse.json({ success: false, error: validation.error || 'Transición no permitida' }, { status: 422 })
    }

    // 9. Validación específica de técnico (diagnóstico / mantenimiento)
    const isDiagnosis   = targetNameLower === 'en diagnóstico'
    const isMaintenance = targetNameLower === 'en mantenimiento'
    if (isDiagnosis || isMaintenance) {
      const techIds = rawBody.assigned_technician_ids
      if (!techIds || !Array.isArray(techIds) || techIds.length === 0) {
        return NextResponse.json({ success: false, error: 'El técnico asignado es requerido para este estado' }, { status: 400 })
      }
    }

    // 10. Validación específica por tipo de evento de correo
    if (targetNameLower === ESTADO_INFORME_ODP) {
      const parsed = informeODPSchema.safeParse(rawBody)
      if (!parsed.success) {
        return NextResponse.json({ success: false, error: 'Faltan datos del informe ODP', details: parsed.error.flatten() }, { status: 400 })
      }
      if (!pdfBuffer) {
        return NextResponse.json({ success: false, error: 'El PDF del informe es obligatorio' }, { status: 400 })
      }
    }

    if (targetNameLower === ESTADO_APROBACION_VENTAS) {
      const parsed = aprobacionVentasSchema.safeParse(rawBody)
      if (!parsed.success) {
        return NextResponse.json({ success: false, error: 'Faltan datos de aprobación de ventas', details: parsed.error.flatten() }, { status: 400 })
      }
    }

    if (targetNameLower === ESTADO_ESPERA_REPUESTO) {
      const parsed = solicitudRepuestosSchema.safeParse(rawBody)
      if (!parsed.success) {
        return NextResponse.json({ success: false, error: 'Faltan datos de la lista de repuestos solicitados', details: parsed.error.flatten() }, { status: 400 })
      }
    }

    if (isCulminadoODP(targetNameLower)) {
      const parsed = culminadoODPSchema.safeParse(rawBody)
      if (!parsed.success) {
        console.error('[POST update-status] culminadoODPSchema validation failed:', parsed.error.flatten())
        return NextResponse.json({ success: false, error: 'Datos de culminado inválidos', details: parsed.error.flatten() }, { status: 400 })
      }
    }

    if (targetNameLower === ESTADO_COORDINACION_CLIENTE) {
      const parsed = coordinacionClienteSchema.safeParse(rawBody)
      if (!parsed.success) {
        return NextResponse.json({ success: false, error: 'Datos de coordinación con el cliente inválidos', details: parsed.error.flatten() }, { status: 400 })
      }
      if (parsed.data.send_email && !parsed.data.email_body?.trim()) {
        return NextResponse.json({ success: false, error: 'Debe ingresar el cuerpo del correo a enviar' }, { status: 400 })
      }
    }

    // 11. Construir payload de actualización
    const updateData: Record<string, any> = {
      current_status_id: new_status_id,
      additional_observations: rawBody.notes?.trim().toUpperCase() || null,
      status_change_notes: rawBody.notes?.trim() || null,
    }

    const isTargetApproval = targetNameLower === 'pendiente de aprobación' || targetNameLower === 'aprobado'
    if (isTargetApproval && !rawBody.report_number) {
      updateData.report_number = `INT-${Date.now()}`
    } else if (rawBody.report_number) {
      updateData.report_number = String(rawBody.report_number).trim().toUpperCase()
    }

    if (rawBody.assigned_technician_ids && Array.isArray(rawBody.assigned_technician_ids) && rawBody.assigned_technician_ids.length > 0) {
      updateData.assigned_technician_ids = rawBody.assigned_technician_ids
    }

    if (rawBody.report_url !== undefined) {
      updateData.report_url = rawBody.report_url?.trim() || null
    }
    if (rawBody.service_report_url !== undefined) {
      updateData.service_report_url = rawBody.service_report_url?.trim() || null
    }
    if (rawBody.vrd_certificate_url !== undefined) {
      updateData.vrd_certificate_url = rawBody.vrd_certificate_url?.trim() || null
    }

    // Al pasar a "Aprobado": agregar o inicializar approved_parts con los ítems del presupuesto (etapa SERVICIO)
    // conservando los repuestos previos de diagnóstico si existían.
    if (targetNameLower === ESTADO_APROBACION_VENTAS) {
      const parsed = aprobacionVentasSchema.parse(rawBody)
      const existingParts: ApprovedPartItem[] = Array.isArray(eq.approved_parts) ? eq.approved_parts : []
      const serviceParts: ApprovedPartItem[] = parsed.items.map((item) => ({
        id:                  crypto.randomUUID(),
        codigo:              item.codigo?.trim().toUpperCase() || undefined,
        descripcion:         item.descripcion,
        cantidad_solicitada: parseInt(item.cantidad, 10) || 1,
        cantidad_entregada:  0,
        precio:              item.precio || '',
        fecha_llegada:       item.fecha_llegada || '',
        tipo:                item.tipo || 'REPUESTO',
        etapa:               'SERVICIO',
      }))
      // Mantenemos los que ya eran de DIAGNOSTICO y anexamos los de SERVICIO
      const diagParts = existingParts.filter(p => p.etapa === 'DIAGNOSTICO')
      updateData.approved_parts = [...diagParts, ...serviceParts]
      updateData.parts_status   = calcPartsStatus(updateData.approved_parts)
    }

    // Al pasar a "En espera de repuesto" (desde diagnóstico): inicializar approved_parts
    // con los ítems solicitados (etapa DIAGNOSTICO) para que Logística pueda hacer entregas en paralelo
    // sin alterar el flujo principal.
    if (targetNameLower === ESTADO_ESPERA_REPUESTO) {
      const parsed = solicitudRepuestosSchema.parse(rawBody)
      const existingParts: ApprovedPartItem[] = Array.isArray(eq.approved_parts) ? eq.approved_parts : []
      const isFromService = previousStateName?.trim().toLowerCase() === 'en mantenimiento' || previousStateName?.trim().toLowerCase() === 'aprobado'
      const etapaAsignada = isFromService ? 'SERVICIO' : 'DIAGNOSTICO'
      
      const newParts: ApprovedPartItem[] = parsed.items.map((item) => ({
        id:                  crypto.randomUUID(),
        codigo:              item.codigo?.trim().toUpperCase() || undefined,
        descripcion:         item.descripcion,
        cantidad_solicitada: parseInt(item.cantidad, 10) || 1,
        cantidad_entregada:  0,
        precio:              '',
        etapa:               etapaAsignada,
      }))
      
      // Si ya habían partes, preservamos las de otra etapa y unimos
      if (existingParts.length > 0) {
        updateData.approved_parts = [...existingParts, ...newParts]
      } else {
        updateData.approved_parts = newParts
      }
      updateData.parts_status   = calcPartsStatus(updateData.approved_parts)
    }
    // 12. Actualizar BD con OCC: verificar que current_status_id no haya cambiado
    const { data: updatedRows, error: updateError } = await (supabase.from('equipment_records') as any)
      .update(updateData)
      .eq('id', equipmentId)
      .eq('current_status_id', expectedStatusId)
      .select('id')

    if (updateError) {
      console.error('[POST update-status] DB update error:', updateError)
      return NextResponse.json({ success: false, error: 'Error al actualizar el estado' }, { status: 500 })
    }

    // OCC: si no se actualizó ninguna fila, el estado fue modificado concurrentemente
    if (!updatedRows || updatedRows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Conflicto de concurrencia: el estado del equipo fue modificado por otro usuario. Recargue la página e intente de nuevo.' },
        { status: 409 }
      )
    }

    // 12b. Sincronizar intervenciones de técnicos (Diagnóstico / Servicio)
    const techIds: number[] = Array.isArray(rawBody.assigned_technician_ids)
      ? rawBody.assigned_technician_ids.map((id: unknown) => Number(id)).filter((n: number) => Number.isInteger(n) && n > 0)
      : []

    await syncTechnicianInterventions({
      supabase,
      equipmentId,
      previousStateName,
      targetStateName: targetName,
      technicianIds: techIds,
      userId: authResult.ctx.userId,
      technicianComments:
        (typeof rawBody.technician_comments === 'string' && rawBody.technician_comments.trim()) ||
        (typeof rawBody.notes === 'string' && rawBody.notes.trim()) ||
        null,
      failureCategory:
        typeof rawBody.failure_category === 'string' && rawBody.failure_category.trim()
          ? rawBody.failure_category.trim().toUpperCase()
          : null,
      complexityLevel:
        rawBody.complexity_level != null && !Number.isNaN(Number(rawBody.complexity_level))
          ? Number(rawBody.complexity_level)
          : null,
    })

    // 13. Disparar correo específico según el estado destino si corresponde
    const threadBase = {
      fr_number:     eq.fr_number,
      client_name:   eq.client_name,
      brand:         eq.brand,
      model:         eq.model,
      serial_number:  eq.serial_number,
      thread_id:     eq.email_thread_id ?? '',
      thread_subject: eq.email_thread_subject ?? null,
    }

    let mailWarning: string | null = null
    const shouldSendCoordinationEmail =
      targetNameLower === ESTADO_COORDINACION_CLIENTE && Boolean(rawBody.send_email)

    const requiresEmail =
      targetNameLower === ESTADO_INFORME_ODP ||
      targetNameLower === ESTADO_APROBACION_VENTAS ||
      targetNameLower === ESTADO_ESPERA_REPUESTO ||
      isCulminadoODP(targetNameLower) ||
      shouldSendCoordinationEmail

    // El bypass de correo requiere un secreto del servidor; un header booleano es falsificable.
    const isLoadTest = isAuthorizedLoadTestBypass(
      request.headers.get('x-load-test-token'),
      process.env.LOAD_TEST_BYPASS_TOKEN
    )
    if (isLoadTest) {
      console.log('[POST update-status] Bypass de correo de prueba autenticado.')
    }

    if (requiresEmail && !isLoadTest) {
      if (!eq.email_thread_id) {
        mailWarning = 'El equipo no tiene un hilo de correo previo registrado, por lo que no se pudo enviar la notificación en hilo.'
      } else {
        after(async () => {
          console.log('[POST update-status] Despachando notificación en hilo (after):', {
            equipmentId,
            targetName,
            email_thread_id: eq.email_thread_id,
          })
          try {
            let mailResult: { success: boolean; skipped?: boolean; error?: string } = { success: true }

            if (targetNameLower === ESTADO_INFORME_ODP && pdfBuffer) {
              const parsed = informeODPSchema.parse(rawBody)
              mailResult = await mailer.sendInformeODP({
                ...threadBase,
                diagnostico:  parsed.diagnostico,
                pdf_buffer:   pdfBuffer,
                pdf_filename: pdfFilename,
              })
            } else if (targetNameLower === ESTADO_APROBACION_VENTAS) {
              const parsed = aprobacionVentasSchema.parse(rawBody)
              mailResult = await mailer.sendAprobacionVentas({
                ...threadBase,
                items:         parsed.items,
                observaciones: parsed.observaciones,
              })
            } else if (targetNameLower === ESTADO_ESPERA_REPUESTO) {
              const parsed = solicitudRepuestosSchema.parse(rawBody)
              mailResult = await mailer.sendSolicitudRepuestos({
                ...threadBase,
                items:         parsed.items,
                observaciones: parsed.observaciones,
              })
            } else if (isCulminadoODP(targetNameLower)) {
              const parsed = culminadoODPSchema.safeParse(rawBody)
              const observaciones = parsed.success
                ? (parsed.data.observaciones ?? '')
                : (typeof rawBody.observaciones === 'string' ? rawBody.observaciones : '')
              const svcUrl = parsed.success
                ? parsed.data.service_report_url ?? null
                : (rawBody.service_report_url?.trim() || null)
              const vrdUrl = parsed.success
                ? parsed.data.vrd_certificate_url ?? null
                : (rawBody.vrd_certificate_url?.trim() || null)
              mailResult = await mailer.sendCulminadoODP({
                ...threadBase,
                observaciones,
                service_report_url:      svcUrl,
                vrd_certificate_url:     vrdUrl,
                service_report_buffer:   serviceReportBuffer,
                service_report_filename: serviceReportFilename,
                vrd_buffer:              vrdBuffer,
                vrd_filename:            vrdFilename,
              })
            } else if (shouldSendCoordinationEmail) {
              const parsed = coordinacionClienteSchema.parse(rawBody)
              mailResult = await mailer.sendCoordinacionCliente({
                ...threadBase,
                cuerpo_correo: parsed.email_body,
                observaciones: rawBody.notes?.trim() || undefined,
              })
            }

            if (!mailResult.success && !mailResult.skipped) {
              console.error('[POST update-status] Mailer warning (after):', mailResult.error)
            }
          } catch (mailErr: any) {
            console.error('[POST update-status] Error sending email notification (after):', mailErr)
          }
        })
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        new_status_name:  targetName,
        new_status_color: (targetState as any).color,
      },
      warning: mailWarning,
    })

  } catch (err) {
    console.error('[POST update-status] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
