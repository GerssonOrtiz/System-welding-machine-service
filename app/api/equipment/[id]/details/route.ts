import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'
import { WorkflowEngine } from '@/lib/workflow/engine'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: equipmentId } = await params
    const authResult = await requireAuth('role, is_active')
    if (!authResult.ok) return authResult.error
    const { supabase, profile } = authResult.ctx

    // 3 y 4. Buscar detalle del equipo, historial e intervenciones técnicas en paralelo
    const [eqRes, histRes, intervRes] = await Promise.all([
      supabase
        .from('equipment_with_status')
        .select('*')
        .eq('id', equipmentId)
        .single(),
      supabase
        .from('status_history')
        .select('*')
        .eq('equipment_id', equipmentId)
        .order('timestamp', { ascending: false }),
      supabase
        .from('technician_interventions')
        .select('*, technicians(id, name)')
        .eq('equipment_id', equipmentId)
        .order('started_at', { ascending: false }),
    ])

    const { data: equipment, error: eqError } = eqRes
    if (eqError || !equipment) {
      return NextResponse.json({ success: false, error: 'Equipo no encontrado' }, { status: 404 })
    }

    const { data: history, error: histError } = histRes
    if (histError) {
      console.error('[GET /api/equipment/[id]/details] Error fetching status history:', histError)
      return NextResponse.json({ success: false, error: 'Error al consultar el historial del equipo' }, { status: 500 })
    }

    const activeEquipment = equipment as any

    // 5. Cargar siguientes estados posibles (usa configuración cacheada)
    const nextStates = await WorkflowEngine.getNextStates(activeEquipment.current_status_id, profile.role, supabase)
    const isTerminal = Boolean(activeEquipment.is_terminal)
    const canAdvance = !isTerminal && nextStates.length > 0

    return NextResponse.json({
      success: true,
      data: {
        equipment: activeEquipment,
        history: history || [],
        interventions: intervRes.data || [],
        next_states: nextStates,
        can_advance: canAdvance,
      }
    })

  } catch (err) {
    console.error('[GET /api/equipment/[id]/details] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
