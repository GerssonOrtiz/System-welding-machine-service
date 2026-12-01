// app/api/equipment/[id]/force-status/route.ts
import { after, NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { requireSuperadmin } from '@/lib/api/auth'
import { forceStatusSchema } from '@/lib/validations/equipment.schema'
import { mailer } from '@/lib/mail/mailer'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: equipmentId } = await params

    // 1. Verificar sesión y permisos de superadmin
    const authResult = await requireSuperadmin()
    if (!authResult.ok) return authResult.error
    const { supabase: normalSupabase, userId, profile } = authResult.ctx

    // 5. Validar body con Zod
    const body = await request.json()
    const parsed = forceStatusSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Datos de override inválidos', details: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const { new_status_id, override_reason, notify_by_email } = parsed.data

    // 6. Verificar que el estado destino existe
    const { data: targetState, error: stateError } = await normalSupabase
      .from('workflow_states')
      .select('name, color')
      .eq('id', new_status_id)
      .single()

    if (stateError || !targetState) {
      return NextResponse.json({ success: false, error: 'El estado destino no existe en el workflow' }, { status: 404 })
    }

    const activeTargetState = targetState as any

    // 7. Verificar que el equipo existe y obtener datos completos para el correo
    const { data: equipment, error: eqError } = await normalSupabase
      .from('equipment_records')
      .select('current_status_id, fr_number, client_name, brand, model, serial_number')
      .eq('id', equipmentId)
      .single()

    if (eqError || !equipment) {
      return NextResponse.json({ success: false, error: 'Equipo no encontrado' }, { status: 404 })
    }

    const activeEquipment = equipment as any

    // 8. Obtener nombre del estado anterior para el historial y el correo
    const { data: previousState } = await normalSupabase
      .from('workflow_states')
      .select('name')
      .eq('id', activeEquipment.current_status_id)
      .single()

    const previousStateName = (previousState as any)?.name ?? 'DESCONOCIDO'

    // 9. Cliente Admin con service_role para bypass de RLS en escritura
    const adminSupabase = createAdminClient()

    // 10. Actualizar el estado del equipo
    const { error: updateError } = await (adminSupabase
      .from('equipment_records') as any)
      .update({
        current_status_id: new_status_id,
        additional_observations: `FORZADO POR SUPERADMIN: ${override_reason.trim().toUpperCase()}`,
      })
      .eq('id', equipmentId)

    if (updateError) {
      console.error('[POST force-status] Database update error:', updateError)
      return NextResponse.json(
        { success: false, error: 'Ocurrió un error al forzar el estado del equipo' },
        { status: 500 }
      )
    }

    // 11. Escribir entrada manual en el historial (audit log)
    const { error: historyError } = await (adminSupabase
      .from('status_history') as any)
      .insert({
        equipment_id: equipmentId,
        previous_status: previousStateName,
        new_status: activeTargetState.name,
        changed_by_id: userId,
        changed_by_username: profile.username,
        changed_by_role: profile.role || 'superadmin',
        is_override: true,
        override_reason: override_reason.trim().toUpperCase(),
        notes: override_reason.trim(),
      })

    if (historyError) {
      console.error('[POST force-status] Error writing status history:', historyError)
    }

    // 12. Correo interno — solo si el superadmin activó la casilla notify_by_email (vía after)
    const mailWarning: string | null = null
    if (notify_by_email) {
      after(async () => {
        try {
          const mailResult = await mailer.sendStatusChange(
            {
              fr_number: activeEquipment.fr_number,
              client_name: activeEquipment.client_name,
              brand: activeEquipment.brand,
              model: activeEquipment.model,
              serial_number: activeEquipment.serial_number,
              new_status_name: activeTargetState.name,
              previous_status_name: previousStateName,
              override_reason: override_reason.trim().toUpperCase(),
              changed_by: profile.username,
            },
            true // isOverride = true → banner amarillo en el correo
          )
          if (!mailResult.success && !mailResult.skipped) {
            console.error('[POST force-status] Background mailer error (after):', mailResult.error)
          }
        } catch (err: any) {
          console.error('[POST force-status] Background mailer error (after):', err)
        }
      })
    }

    return NextResponse.json({
      success: true,
      data: {
        new_status_name: activeTargetState.name,
        new_status_color: activeTargetState.color,
      },
      warning: mailWarning,
    })

  } catch (err) {
    console.error('[POST force-status] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}