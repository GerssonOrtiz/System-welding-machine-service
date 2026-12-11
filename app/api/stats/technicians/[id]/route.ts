import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'
import { interventionStageSchema } from '@/lib/validations/technician-intervention.schema'

const ALLOWED_ROLES = new Set(['superadmin', 'admin', 'operaciones', 'visualizador'])

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const technicianId = Number(id)
    if (!Number.isInteger(technicianId) || technicianId <= 0) {
      return NextResponse.json({ success: false, error: 'ID de técnico inválido' }, { status: 400 })
    }

    const authResult = await requireAuth('role, is_active')
    if (!authResult.ok) return authResult.error
    const { supabase, profile } = authResult.ctx

    if (!ALLOWED_ROLES.has(profile.role)) {
      return NextResponse.json({ success: false, error: 'Sin permisos para consultar estadísticas de técnicos' }, { status: 403 })
    }

    const sp = request.nextUrl.searchParams
    const rawStage = sp.get('stage')
    const parsedStage = rawStage ? interventionStageSchema.safeParse(rawStage) : null
    if (parsedStage && !parsedStage.success) {
      return NextResponse.json({ success: false, error: 'Etapa inválida (DIAGNOSTICO | SERVICIO)' }, { status: 400 })
    }

    const limit = Math.min(200, Math.max(1, Number(sp.get('limit') ?? 50) || 50))
    const offset = Math.max(0, Number(sp.get('offset') ?? 0) || 0)

    const [summaryRes, logRes] = await Promise.all([
      supabase.rpc('get_technician_performance_summary', {
        p_start_date: sp.get('startDate') || null,
        p_end_date: sp.get('endDate') || null,
        p_stage: parsedStage?.data ?? null,
        p_technician_id: technicianId,
      }),
      supabase.rpc('get_technician_equipment_log', {
        p_technician_id: technicianId,
        p_stage: parsedStage?.data ?? null,
        p_limit: limit,
        p_offset: offset,
      }),
    ])

    if (summaryRes.error || logRes.error) {
      console.error('[GET /api/stats/technicians/[id]] RPC error:', summaryRes.error || logRes.error)
      return NextResponse.json({ success: false, error: 'Error al consultar bitácora del técnico' }, { status: 500 })
    }

    const summary = Array.isArray(summaryRes.data) ? summaryRes.data[0] ?? null : null
    if (!summary) {
      return NextResponse.json({ success: false, error: 'Técnico no encontrado' }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      data: {
        summary,
        log: logRes.data ?? [],
      },
    })
  } catch (err) {
    console.error('[GET /api/stats/technicians/[id]] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
