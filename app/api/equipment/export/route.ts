import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'
import { canExportData } from '@/types/user'
import ExcelJS from 'exceljs'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth('role, is_active')
    if (!authResult.ok) return authResult.error
    const { supabase, profile } = authResult.ctx

    if (!canExportData(profile.role as any)) {
      return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 })
    }

    const format = request.nextUrl.searchParams.get('format') || 'xlsx'

    // 3. Obtener todos los equipos proyectando únicamente las columnas exportadas
    const { data: equipments, error } = await supabase
      .from('equipment_with_status')
      .select(
        'fr_number, report_number, client_name, service_type, brand, model, serial_number, ' +
        'status_name, diagnosis_tech_username, maintenance_tech_username, client_report, ' +
        'accessories, condition_in, additional_observations, date_in, start_diagnosis_at, ' +
        'end_diagnosis_at, approval_at, start_maintenance_at, end_maintenance_at, days_elapsed'
      )
      .order('date_in', { ascending: false })

    if (error) {
      console.error('[GET /api/equipment/export] Database fetch error:', error)
      return NextResponse.json({ success: false, error: 'Error al obtener equipos de la base de datos' }, { status: 500 })
    }

    // Mapear los datos a la estructura exacta de exportación requerida
    const formattedData = (equipments || []).map((eq: any) => ({
      'FR': eq.fr_number || '',
      'N° Informe': eq.report_number || '',
      'Cliente': eq.client_name || '',
      'Tipo Servicio': eq.service_type || '',
      'Marca': eq.brand || '',
      'Modelo': eq.model || '',
      'N° Serie': eq.serial_number || '',
      'Estado Actual': eq.status_name || '',
      'Técnico Diagnóstico': eq.diagnosis_tech_username || '',
      'Técnico Mantenimiento': eq.maintenance_tech_username || '',
      'Reporte Cliente': eq.client_report || '',
      'Accesorios': eq.accessories || '',
      'Condición Ingreso': eq.condition_in || '',
      'Observaciones': eq.additional_observations || '',
      'Fecha Ingreso': eq.date_in ? new Date(eq.date_in).toLocaleString('es-PE') : '',
      'Inicio Diagnóstico': eq.start_diagnosis_at ? new Date(eq.start_diagnosis_at).toLocaleString('es-PE') : '',
      'Fin Diagnóstico': eq.end_diagnosis_at ? new Date(eq.end_diagnosis_at).toLocaleString('es-PE') : '',
      'Aprobación': eq.approval_at ? new Date(eq.approval_at).toLocaleString('es-PE') : '',
      'Inicio Mantenimiento': eq.start_maintenance_at ? new Date(eq.start_maintenance_at).toLocaleString('es-PE') : '',
      'Fin Mantenimiento': eq.end_maintenance_at ? new Date(eq.end_maintenance_at).toLocaleString('es-PE') : '',
      'Días Transcurridos': eq.days_elapsed || 0,
    }))

    const dateStr = new Date().toISOString().split('T')[0]

    // 4. Generar archivo Excel o CSV
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet('Equipos')
    if (formattedData.length > 0) {
      worksheet.columns = Object.keys(formattedData[0]).map((key) => ({ header: key, key }))
      worksheet.addRows(formattedData)
    }

    if (format === 'csv') {
      const csvBuffer = await workbook.csv.writeBuffer()
      const csvOutput = Buffer.from(csvBuffer).toString('utf-8')

      // UTF-8 BOM prefix to prevent Excel representation problems with accents
      const bom = '\uFEFF'
      const response = new NextResponse(bom + csvOutput, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="cabelab-equipos-${dateStr}.csv"`,
        },
      })
      return response
    } else {
      const xlsxBuffer = await workbook.xlsx.writeBuffer()

      const response = new NextResponse(Buffer.from(xlsxBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="cabelab-equipos-${dateStr}.xlsx"`,
        },
      })
      return response
    }
  } catch (err) {
    console.error('[GET /api/equipment/export] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno al exportar los datos' }, { status: 500 })
  }
}
