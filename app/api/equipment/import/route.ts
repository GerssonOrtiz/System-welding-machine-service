import { NextRequest, NextResponse } from 'next/server'
import { requireSuperadmin } from '@/lib/api/auth'
import { createAdminClient } from '@/lib/supabase/server'
import ExcelJS from 'exceljs'
import { hasZipSignature, isWithinSizeLimit } from '@/lib/security/input'

const MAX_IMPORT_BYTES = 5 * 1024 * 1024
const MAX_IMPORT_ROWS = 5000

function excelCellValue(value: unknown): unknown {
  if (value === null || value === undefined) return ''
  if (value instanceof Date || typeof value !== 'object') return value
  const cell = value as { text?: unknown; richText?: Array<{ text?: string }>; result?: unknown }
  if (typeof cell.text === 'string') return cell.text
  if (Array.isArray(cell.richText)) return cell.richText.map((part) => part.text || '').join('')
  if ('result' in cell) return excelCellValue(cell.result)
  return ''
}


export async function POST(request: NextRequest) {
  try {
    const authResult = await requireSuperadmin()
    if (!authResult.ok) return authResult.error
    const { supabase, userId } = authResult.ctx
    const adminSupabase = createAdminClient()

    // 3. Leer FormData y procesar archivo
    const declaredLength = request.headers.get('content-length')
    if (declaredLength && !isWithinSizeLimit(Number(declaredLength), MAX_IMPORT_BYTES + 256 * 1024)) {
      return NextResponse.json({ success: false, error: 'El archivo excede el límite de 5 MB.' }, { status: 413 })
    }
    const formData = await request.formData()
    const fileValue = formData.get('file')

    if (!(fileValue instanceof File)) {
      return NextResponse.json({ success: false, error: 'No se envió un archivo válido.' }, { status: 400 })
    }
    const file = fileValue
    if (!isWithinSizeLimit(file.size, MAX_IMPORT_BYTES)) {
      return NextResponse.json({ success: false, error: 'El archivo debe pesar como máximo 5 MB.' }, { status: 413 })
    }
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      return NextResponse.json({ success: false, error: 'Solo se permiten archivos .xlsx.' }, { status: 415 })
    }
    const allowedTypes = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/octet-stream']
    if (file.type && !allowedTypes.includes(file.type)) {
      return NextResponse.json({ success: false, error: 'El tipo de archivo no es compatible con XLSX.' }, { status: 415 })
    }

    const bytes = Buffer.from(await file.arrayBuffer())
    if (!hasZipSignature(bytes)) {
      return NextResponse.json({ success: false, error: 'El contenido del archivo no parece ser un XLSX válido.' }, { status: 400 })
    }
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(bytes as unknown as Parameters<typeof workbook.xlsx.load>[0])
    const worksheet = workbook.worksheets[0]
    if (!worksheet) {
      return NextResponse.json({ success: false, error: 'El libro no contiene hojas de cálculo.' }, { status: 400 })
    }
    if (worksheet.rowCount - 1 > MAX_IMPORT_ROWS) {
      return NextResponse.json({ success: false, error: `El archivo supera el máximo de ${MAX_IMPORT_ROWS} filas.` }, { status: 413 })
    }
    const headers = Array.from({ length: worksheet.columnCount }, (_, index) =>
      String(excelCellValue(worksheet.getRow(1).getCell(index + 1).value) ?? '').trim()
    )
    const rawRows: Array<Record<string, unknown>> = []
    for (let rowIndex = 2; rowIndex <= worksheet.rowCount; rowIndex++) {
      const row: Record<string, unknown> = {}
      headers.forEach((header, index) => {
        if (header) row[header] = excelCellValue(worksheet.getRow(rowIndex).getCell(index + 1).value)
      })
      if (Object.values(row).some((value) => value !== '' && value !== null && value !== undefined)) rawRows.push(row)
    }

    if (rawRows.length === 0) {
      return NextResponse.json({ success: false, error: 'El archivo Excel está vacío o no tiene el formato correcto' }, { status: 400 })
    }

    let importedCount = 0
    let skippedCount = 0
    const errorsList: Array<{ row: number; fr: string | null; reason: string }> = []

    // Obtener todos los estados del workflow para mapeo dinámico
    const { data: allWorkflowStates, error: stateError } = await supabase
      .from('workflow_states')
      .select('id, name, is_initial') as any

    if (stateError || !allWorkflowStates || allWorkflowStates.length === 0) {
      return NextResponse.json({ success: false, error: 'No se pudieron consultar los estados del workflow' }, { status: 500 })
    }

    const initialState = allWorkflowStates.find((s: any) => s.is_initial)
    if (!initialState) {
      return NextResponse.json({ success: false, error: 'No se encontró un estado inicial del workflow' }, { status: 500 })
    }

    const statesMap = new Map<string, number>()
    for (const st of allWorkflowStates) {
      statesMap.set(st.name.trim().toUpperCase(), st.id)
    }

    const parseExcelDate = (val: any): string | null => {
      if (!val) return null
      if (val instanceof Date) {
        return val.toISOString()
      }
      if (typeof val === 'number') {
        const date = new Date((val - 25569) * 86400 * 1000)
        return date.toISOString()
      }
      const str = val.toString().trim()
      if (!str) return null

      const parts = str.split(/[-\/]/)
      if (parts.length === 3) {
        let day = parseInt(parts[0], 10)
        let month = parseInt(parts[1], 10) - 1
        let year = parseInt(parts[2], 10)
        if (year < 100) year += 2000

        if (parts[0].length === 4) {
          year = parseInt(parts[0], 10)
          month = parseInt(parts[1], 10) - 1
          day = parseInt(parts[2], 10)
        }

        const date = new Date(year, month, day)
        if (!isNaN(date.getTime())) {
          return date.toISOString()
        }
      }

      const parsed = new Date(str)
      if (!isNaN(parsed.getTime())) {
        return parsed.toISOString()
      }

      return null
    }

    // Helper para leer un campo flexible de la fila con múltiples variantes de nombre
    const readField = (row: any, ...keys: string[]): string => {
      for (const key of keys) {
        const val = row[key]
        if (val !== undefined && val !== null && val.toString().trim() !== '') {
          return val.toString().trim()
        }
      }
      return ''
    }

    // Consultar FRs existentes en chunks en lugar de traer toda la tabla
    const candidateFrs = Array.from(
      new Set(
        rawRows
          .map((row) =>
            readField(row, 'FR', 'fr', 'fr_number', 'Nro FR', 'NRO FR', 'NRO. FR', 'N° FR').toUpperCase()
          )
          .filter(Boolean)
      )
    )

    const existingFrSet = new Set<string>()
    const CHUNK_SIZE = 500
    for (let i = 0; i < candidateFrs.length; i += CHUNK_SIZE) {
      const chunk = candidateFrs.slice(i, i + CHUNK_SIZE)
      const { data: existingChunk, error: fetchChunkError } = await supabase
        .from('equipment_records')
        .select('fr_number')
        .in('fr_number', chunk)

      if (fetchChunkError) {
        return NextResponse.json({ success: false, error: 'Error al consultar registros existentes' }, { status: 500 })
      }
      for (const item of existingChunk || []) {
        if ((item as any).fr_number) {
          existingFrSet.add((item as any).fr_number.toUpperCase())
        }
      }
    }

    const recordsToInsert: any[] = []

    // Iterar cada fila del Excel
    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i]
      const rowNumber = i + 2 // Base 1 + cabecera

      // ─── Mapeo de columnas del Excel del usuario ───────────────────────────
      // Formato: FR | No DIAG | CLIENTE | FECHA DE INGRESO | MARCA | MODELO | NUMERO DE SERIE | REPORTE DE CLIENTE | ACCESORIOS | ESTADO | CONDICION
      
      const frValue = readField(row,
        'FR', 'fr', 'fr_number', 'Nro FR', 'NRO FR', 'NRO. FR', 'N° FR'
      ).toUpperCase()

      const reportNumberValue = readField(row,
        'No DIAG', 'NO DIAG', 'no diag', 'N° DIAG', 'NRO DIAG', 'report_number', 'N° Informe', 'N° INFORME'
      )

      const clientNameValue = readField(row,
        'CLIENTE', 'Cliente', 'cliente', 'client_name'
      ).toUpperCase()

      const brandRaw = readField(row,
        'MARCA', 'Marca', 'marca', 'brand'
      )
      const brandValue = brandRaw !== '' ? brandRaw.toUpperCase() : 'S/M'

      const modelRaw = readField(row,
        'MODELO', 'Modelo', 'modelo', 'model'
      )
      const modelValue = modelRaw !== '' ? modelRaw.toUpperCase() : 'S/M'

      // Serial: si está vacío → "N/S"
      const serialRaw = readField(row,
        'NUMERO DE SERIE', 'Numero de Serie', 'N° Serie', 'N° SERIE', 'serial_number', 'SERIE', 'Serie'
      )
      const serialValue = serialRaw !== '' ? serialRaw.toUpperCase() : 'N/S'

      const clientReportValue = readField(row,
        'REPORTE DE CLIENTE', 'Reporte de Cliente', 'reporte_cliente', 'client_report', 'REPORTE CLIENTE'
      )

      const accessoriesValue = readField(row,
        'ACCESORIOS', 'Accesorios', 'accesorios', 'accessories'
      )

      const conditionValue = readField(row,
        'CONDICION', 'Condición Ingreso', 'CONDICIÓN', 'condition_in', 'condicion_ingreso', 'CONDICION INGRESO'
      )

      // ESTADO: Buscar coincidencia con la base de datos
      let stateRaw = readField(row,
        'ESTADO', 'Estado', 'estado', 'status', 'status_name'
      ).trim().toUpperCase()

      // Mapeo de sinónimos comunes del Excel (sin acentos o variaciones) a nombres oficiales
      const stateSynonyms: Record<string, string> = {
        'DIAGNOSTICO': 'EN DIAGNÓSTICO',
        'EN DIAGNOSTICO': 'EN DIAGNÓSTICO',
        'PENDIENTE DE APROBACION': 'PENDIENTE DE APROBACIÓN',
        'PENDIENTE APROBACION': 'PENDIENTE DE APROBACIÓN',
        'ESPERA DE REPUESTO': 'EN ESPERA DE REPUESTO',
        'MANTENIMIENTO': 'EN MANTENIMIENTO',
        'EN REPARACION': 'EN MANTENIMIENTO',
        'REPARACION': 'EN MANTENIMIENTO',
        'TERMINADO': 'ENTREGADO',
        'CULMINADO': 'ENTREGADO',
      }

      if (stateSynonyms[stateRaw]) {
        stateRaw = stateSynonyms[stateRaw]
      }

      // El estado ya se llama 'ENTREGADO' en la base de datos según el nuevo workflow simplificado
      const currentStatusId = statesMap.get(stateRaw) || initialState.id

      // FECHA DE INGRESO: Leer e interpretar la fecha de ingreso
      const dateInRaw = row['FECHA DE INGRESO'] || row['Fecha de Ingreso'] || row['Fecha Ingreso'] || row['fecha_ingreso'] || row['DATE_IN'] || row['date_in']
      const dateInValue = parseExcelDate(dateInRaw) || new Date().toISOString()

      // ─── Validación mínima ─────────────────────────────────────────────────
      if (!clientNameValue) {
        errorsList.push({ row: rowNumber, fr: frValue || 'S/N', reason: 'El campo CLIENTE está vacío' })
        continue
      }

      // Generar FR único si no viene especificado
      let frUpper = frValue
      if (!frUpper) {
        let suffix = 0
        let generatedFr = `S-FR-${Date.now()}-${i}`
        while (existingFrSet.has(generatedFr)) {
          generatedFr = `S-FR-${Date.now()}-${i}-${suffix++}`
        }
        frUpper = generatedFr
      }

      // ─── Verificar duplicado en memoria ────────────────────────────────────
      if (existingFrSet.has(frUpper)) {
        skippedCount++
        errorsList.push({ row: rowNumber, fr: frUpper, reason: 'Ya existe en el sistema (omitido)' })
        continue
      }

      // Agregar a la lista de inserción
      recordsToInsert.push({
        fr_number:               frUpper,
        client_name:             clientNameValue,
        service_type:            'REVISION_GENERAL', // Tipo por defecto ya que el Excel no lo incluye
        brand:                   brandValue,
        model:                   modelValue,
        serial_number:           serialValue,
        report_number:           reportNumberValue !== '' ? reportNumberValue.toUpperCase() : '--',
        client_report:           clientReportValue  !== '' ? clientReportValue.toUpperCase()  : '--',
        accessories:             accessoriesValue   !== '' ? accessoriesValue.toUpperCase()   : '--',
        condition_in:            conditionValue     !== '' ? conditionValue.toUpperCase()     : '--',
        additional_observations: null,
        current_status_id:       currentStatusId,
        date_in:                 dateInValue,
        created_by:              userId,
      })

      // Registrar en el set para evitar duplicados internos dentro del mismo Excel
      existingFrSet.add(frUpper)
    }

    // ─── Inserción masiva (bulk insert) ────────────────────────────────────────
    if (recordsToInsert.length > 0) {
      const { error: insertError } = await (adminSupabase
        .from('equipment_records') as any)
        .insert(recordsToInsert)

      if (insertError) {
        console.error('[POST /api/equipment/import] Bulk insert error:', insertError)
        return NextResponse.json({ success: false, error: 'Error al guardar los registros en la base de datos' }, { status: 500 })
      }
      importedCount = recordsToInsert.length
    }

    return NextResponse.json({
      success: true,
      data: {
        imported: importedCount,
        skipped: skippedCount,
        errors: errorsList,
      },
    })

  } catch (err: any) {
    console.error('[POST /api/equipment/import] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno al importar los datos: ' + (err?.message || '') }, { status: 500 })
  }
}
