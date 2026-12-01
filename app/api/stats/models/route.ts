// app/api/stats/models/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api/auth'
import {
  computeModelDeepStats,
  RawEquipmentRecord,
  RawStatusHistoryRecord
} from '@/lib/stats/model-forecast'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth('role, is_active')
    if (!authResult.ok) return authResult.error
    const { supabase } = authResult.ctx

    const { searchParams } = new URL(request.url)
    const brandFilter = searchParams.get('brand')?.trim().toUpperCase() || null
    const serviceTypeFilter = searchParams.get('service_type')?.trim() || null
    const modelParam = searchParams.get('model')?.trim().toUpperCase() || null

    // 1. Si no se solicita un modelo específico, usar RPC agregada en Postgres
    if (!modelParam) {
      const { data: rows, error: rpcErr } = await (supabase as any).rpc('get_model_stats', {
        p_brand: brandFilter,
        p_service_type: serviceTypeFilter,
      })

      if (rpcErr) {
        console.error('[GET /api/stats/models] RPC error:', rpcErr)
        return NextResponse.json({ success: false, error: 'Error al consultar estadísticas de modelos' }, { status: 500 })
      }

      const modelSummaries = (rows || []).map((r: any) => ({
        brand: r.brand,
        model: r.model,
        total_services: Number(r.total_services ?? 0),
        completed_services: Number(r.completed_services ?? 0),
        avg_total_days: Number(r.avg_total_days ?? 0),
        median_total_days: Number(r.median_total_days ?? 0),
        delayed_rate: Number(r.delayed_rate ?? 0),
      }))

      return NextResponse.json({
        success: true,
        data: modelSummaries
      })
    }

    // 2. Si se solicitó un modelo específico, consultar registros de ese modelo y su historial en paralelo
    const PAGE_SIZE = 1000
    const allRecords: RawEquipmentRecord[] = []
    let from = 0

    while (true) {
      let query = supabase
        .from('equipment_records')
        .select(`
          id,
          fr_number,
          brand,
          model,
          service_type,
          date_in,
          start_diagnosis_at,
          end_diagnosis_at,
          pending_approval_at,
          approval_at,
          start_maintenance_at,
          end_maintenance_at,
          finalized_at,
          current_status_id,
          workflow_states (
            id,
            name,
            is_terminal
          )
        `)
        .ilike('model', modelParam)
        .range(from, from + PAGE_SIZE - 1)

      if (brandFilter) {
        query = query.ilike('brand', brandFilter)
      }

      if (serviceTypeFilter) {
        query = query.eq('service_type', serviceTypeFilter as any)
      }

      const { data: records, error } = await query

      if (error) {
        console.error('[GET /api/stats/models] Database error:', error)
        return NextResponse.json({ success: false, error: 'Error al consultar equipos' }, { status: 500 })
      }

      if (!records || records.length === 0) break
      allRecords.push(...(records as unknown as RawEquipmentRecord[]))
      if (records.length < PAGE_SIZE) break
      from += PAGE_SIZE
    }

    const modelRecords = allRecords.filter(r => (r.model || '').trim().toUpperCase() === modelParam)
    const equipmentIds = modelRecords.map(r => r.id)
    let historyData: RawStatusHistoryRecord[] = []

    if (equipmentIds.length > 0) {
      const CHUNK_SIZE = 100
      const chunks: string[][] = []
      for (let i = 0; i < equipmentIds.length; i += CHUNK_SIZE) {
        chunks.push(equipmentIds.slice(i, i + CHUNK_SIZE))
      }

      const chunkResults = await Promise.all(
        chunks.map((chunk) =>
          supabase
            .from('status_history')
            .select('equipment_id, previous_status, new_status, changed_by_role, notes, is_override, override_reason, timestamp')
            .in('equipment_id', chunk)
            .order('timestamp', { ascending: false })
            .limit(200)
        )
      )

      for (const { data: hist, error: histErr } of chunkResults) {
        if (histErr) {
          console.error('[GET /api/stats/models] Error fetching status history:', histErr)
          return NextResponse.json({ success: false, error: 'Error al consultar historial de estados' }, { status: 500 })
        }
        if (hist) {
          historyData.push(...(hist as unknown as RawStatusHistoryRecord[]))
        }
      }
      historyData.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      historyData = historyData.slice(0, 200)
    }

    const deepData = computeModelDeepStats(
      modelParam,
      modelRecords[0]?.brand || brandFilter || 'S/M',
      modelRecords,
      historyData
    )

    return NextResponse.json({
      success: true,
      data: deepData
    })

  } catch (err: any) {
    console.error('[GET /api/stats/models] Unexpected error:', err)
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 })
  }
}
