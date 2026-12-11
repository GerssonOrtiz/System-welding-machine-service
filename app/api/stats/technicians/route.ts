import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'
import { technicianStatsQuerySchema } from '@/lib/validations/technician-intervention.schema'

const ALLOWED_ROLES = new Set(['superadmin', 'admin', 'operaciones', 'visualizador'])

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth('role, is_active')
    if (!authResult.ok) return authResult.error
    const { supabase, profile } = authResult.ctx

    if (!ALLOWED_ROLES.has(profile.role)) {
      return NextResponse.json({ success: false, error: 'Sin permisos para consultar estadísticas de técnicos' }, { status: 403 })
    }

    const sp = request.nextUrl.searchParams
    const parsed = technicianStatsQuerySchema.safeParse({
      startDate: sp.get('startDate') || undefined,
      endDate: sp.get('endDate') || undefined,
      stage: sp.get('stage') || undefined,
      technicianId: sp.get('technicianId') || undefined,
    })

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Parámetros de consulta inválidos', details: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const { startDate, endDate, stage, technicianId } = parsed.data

    const { data, error } = await supabase.rpc('get_technician_performance_summary', {
      p_start_date: startDate ?? null,
      p_end_date: endDate ?? null,
      p_stage: stage ?? null,
      p_technician_id: technicianId ?? null,
    })

    if (error) {
      console.error('[GET /api/stats/technicians] RPC error:', error)
      return NextResponse.json({ success: false, error: 'Error al calcular rendimiento de técnicos' }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: data ?? [] })
  } catch (err) {
    console.error('[GET /api/stats/technicians] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
