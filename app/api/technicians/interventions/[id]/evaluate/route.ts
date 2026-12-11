import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'
import { evaluateInterventionSchema } from '@/lib/validations/technician-intervention.schema'

const EVALUATOR_ROLES = new Set(['superadmin', 'admin', 'operaciones'])

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: interventionId } = await params
    const authResult = await requireAuth('role, is_active')
    if (!authResult.ok) return authResult.error
    const { supabase, userId, profile } = authResult.ctx

    if (!EVALUATOR_ROLES.has(profile.role)) {
      return NextResponse.json({ success: false, error: 'Sin permisos para evaluar intervenciones' }, { status: 403 })
    }

    const body = await request.json()
    const parsed = evaluateInterventionSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Datos de evaluación inválidos', details: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from('technician_interventions')
      .update({
        ...parsed.data,
        evaluated_by: userId,
        evaluated_at: new Date().toISOString(),
      })
      .eq('id', interventionId)
      .select('*')
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ success: false, error: 'Intervención no encontrada' }, { status: 404 })
      }
      console.error('[PATCH /api/technicians/interventions/[id]/evaluate] DB error:', error)
      return NextResponse.json({ success: false, error: 'Error al guardar evaluación' }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (err) {
    console.error('[PATCH /api/technicians/interventions/[id]/evaluate] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
