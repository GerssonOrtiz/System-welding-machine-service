import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'
import { interventionStageSchema } from '@/lib/validations/technician-intervention.schema'

const ALLOWED_ROLES = new Set(['superadmin', 'admin'])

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

    const limit = Math.min(1000, Math.max(1, Number(sp.get('limit') ?? 1000) || 1000))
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

    const logs = (logRes.data ?? []) as Array<{
      brand: string | null
      model: string | null
      stage: 'DIAGNOSTICO' | 'SERVICIO'
      outcome: string
      started_at: string
      effective_minutes: number | null
      business_days_elapsed: number | null
      technician_comments: string | null
      failure_category: string | null
      is_on_time: boolean | null
      rework_required: boolean
      supervisor_notes: string | null
    }>

    // Agregar estadísticas por marca
    const brandMap = new Map<string, {
      brand: string
      total_count: number
      diagnosis_count: number
      service_count: number
      eff_sum: number
      eff_count: number
      days_sum: number
      days_count: number
    }>()

    // Agregar estadísticas por modelo
    const modelMap = new Map<string, {
      brand: string
      model: string
      total_count: number
      diagnosis_count: number
      service_count: number
      completed_count: number
      in_progress_count: number
      eff_sum: number
      eff_count: number
      min_effective_minutes: number | null
      max_effective_minutes: number | null
      days_sum: number
      days_count: number
      on_time_count: number
      on_time_total: number
      rework_count: number
      failure_categories: Map<string, number>
      observations: Array<{
        stage: 'DIAGNOSTICO' | 'SERVICIO'
        comment: string
        failure_category: string | null
        supervisor_notes: string | null
        effective_minutes: number | null
        business_days_elapsed: number | null
        is_on_time: boolean | null
        rework_required: boolean
        started_at: string
      }>
    }>()

    for (const item of logs) {
      const brand = (item.brand || 'Sin marca').trim()
      const model = (item.model || 'Sin modelo').trim()
      const modelKey = `${brand}|||${model}`

      let bEntry = brandMap.get(brand)
      if (!bEntry) {
        bEntry = {
          brand,
          total_count: 0,
          diagnosis_count: 0,
          service_count: 0,
          eff_sum: 0,
          eff_count: 0,
          days_sum: 0,
          days_count: 0,
        }
        brandMap.set(brand, bEntry)
      }
      bEntry.total_count += 1
      if (item.stage === 'DIAGNOSTICO') bEntry.diagnosis_count += 1
      if (item.stage === 'SERVICIO') bEntry.service_count += 1
      if (item.effective_minutes != null) {
        bEntry.eff_sum += Number(item.effective_minutes)
        bEntry.eff_count += 1
      }
      if (item.business_days_elapsed != null) {
        bEntry.days_sum += Number(item.business_days_elapsed)
        bEntry.days_count += 1
      }

      let mEntry = modelMap.get(modelKey)
      if (!mEntry) {
        mEntry = {
          brand,
          model,
          total_count: 0,
          diagnosis_count: 0,
          service_count: 0,
          completed_count: 0,
          in_progress_count: 0,
          eff_sum: 0,
          eff_count: 0,
          min_effective_minutes: null,
          max_effective_minutes: null,
          days_sum: 0,
          days_count: 0,
          on_time_count: 0,
          on_time_total: 0,
          rework_count: 0,
          failure_categories: new Map(),
          observations: [],
        }
        modelMap.set(modelKey, mEntry)
      }
      mEntry.total_count += 1
      if (item.stage === 'DIAGNOSTICO') mEntry.diagnosis_count += 1
      if (item.stage === 'SERVICIO') mEntry.service_count += 1
      if (item.outcome === 'COMPLETADO') mEntry.completed_count += 1
      if (item.outcome === 'EN_PROGRESO') mEntry.in_progress_count += 1

      if (item.effective_minutes != null) {
        const mins = Number(item.effective_minutes)
        mEntry.eff_sum += mins
        mEntry.eff_count += 1
        mEntry.min_effective_minutes =
          mEntry.min_effective_minutes == null ? mins : Math.min(mEntry.min_effective_minutes, mins)
        mEntry.max_effective_minutes =
          mEntry.max_effective_minutes == null ? mins : Math.max(mEntry.max_effective_minutes, mins)
      }
      if (item.business_days_elapsed != null) {
        mEntry.days_sum += Number(item.business_days_elapsed)
        mEntry.days_count += 1
      }
      if (item.is_on_time != null) {
        mEntry.on_time_total += 1
        if (item.is_on_time) mEntry.on_time_count += 1
      }
      if (item.rework_required) {
        mEntry.rework_count += 1
      }
      if (item.failure_category) {
        const cat = item.failure_category.trim()
        mEntry.failure_categories.set(cat, (mEntry.failure_categories.get(cat) ?? 0) + 1)
      }
      if (item.technician_comments || item.supervisor_notes || item.failure_category) {
        mEntry.observations.push({
          stage: item.stage,
          comment: item.technician_comments?.trim() || '',
          failure_category: item.failure_category?.trim() || null,
          supervisor_notes: item.supervisor_notes?.trim() || null,
          effective_minutes: item.effective_minutes,
          business_days_elapsed: item.business_days_elapsed,
          is_on_time: item.is_on_time,
          rework_required: item.rework_required,
          started_at: item.started_at,
        })
      }
    }

    const brand_stats = Array.from(brandMap.values())
      .map((b) => ({
        brand: b.brand,
        total_count: b.total_count,
        diagnosis_count: b.diagnosis_count,
        service_count: b.service_count,
        avg_effective_minutes: b.eff_count > 0 ? Math.round(b.eff_sum / b.eff_count) : null,
        avg_business_days: b.days_count > 0 ? Number((b.days_sum / b.days_count).toFixed(1)) : null,
      }))
      .sort((a, b) => b.total_count - a.total_count)

    const model_stats = Array.from(modelMap.values())
      .map((m) => ({
        brand: m.brand,
        model: m.model,
        total_count: m.total_count,
        diagnosis_count: m.diagnosis_count,
        service_count: m.service_count,
        completed_count: m.completed_count,
        in_progress_count: m.in_progress_count,
        avg_effective_minutes: m.eff_count > 0 ? Math.round(m.eff_sum / m.eff_count) : null,
        min_effective_minutes: m.min_effective_minutes,
        max_effective_minutes: m.max_effective_minutes,
        avg_business_days: m.days_count > 0 ? Number((m.days_sum / m.days_count).toFixed(1)) : null,
        on_time_rate: m.on_time_total > 0 ? Math.round((m.on_time_count / m.on_time_total) * 100) : null,
        rework_count: m.rework_count,
        failure_categories: Array.from(m.failure_categories.entries())
          .map(([category, count]) => ({ category, count }))
          .sort((a, b) => b.count - a.count),
        observations: m.observations,
      }))
      .sort((a, b) => b.total_count - a.total_count)

    return NextResponse.json({
      success: true,
      data: {
        summary,
        brand_stats,
        model_stats,
        log: logs,
      },
    })
  } catch (err) {
    console.error('[GET /api/stats/technicians/[id]] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
