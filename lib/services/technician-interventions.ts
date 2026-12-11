import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

type InterventionStage = Database['public']['Enums']['intervention_stage_enum']

interface SyncInterventionsParams {
  supabase: SupabaseClient<Database>
  equipmentId: string
  previousStateName: string | null | undefined
  targetStateName: string
  technicianIds: number[]
  userId: string
  technicianComments?: string | null
  failureCategory?: string | null
  complexityLevel?: number | null
}

function normalizeStateName(name: string | null | undefined): string {
  return (name ?? '').trim().toLowerCase()
}

function getStageForState(stateName: string): InterventionStage | null {
  const normalized = normalizeStateName(stateName)
  if (normalized === 'en diagnóstico' || normalized === 'en diagnostico') {
    return 'DIAGNOSTICO'
  }
  if (normalized === 'en mantenimiento') {
    return 'SERVICIO'
  }
  return null
}

/**
 * Sincroniza las intervenciones de técnicos en `technician_interventions`
 * al ocurrir una transición de estado en `equipment_records`.
 * No lanza excepciones fatales para no bloquear el flujo principal del workflow.
 */
export async function syncTechnicianInterventions({
  supabase,
  equipmentId,
  previousStateName,
  targetStateName,
  technicianIds,
  userId,
  technicianComments,
  failureCategory,
  complexityLevel,
}: SyncInterventionsParams): Promise<void> {
  try {
    const prevNorm = normalizeStateName(previousStateName)
    const targetNorm = normalizeStateName(targetStateName)
    const prevStage = getStageForState(previousStateName ?? '')
    const targetStage = getStageForState(targetStateName)

    const nowIso = new Date().toISOString()

    // 1. Si sale de 'En diagnóstico' o 'En mantenimiento' hacia otro estado distinto
    if (prevStage && prevNorm !== targetNorm) {
      const isPausingForParts = targetNorm === 'en espera de repuesto'

      const { data: activeRows } = await supabase
        .from('technician_interventions')
        .select('id, started_at, sla_target_minutes')
        .eq('equipment_id', equipmentId)
        .eq('stage', prevStage)
        .eq('outcome', 'EN_PROGRESO')

      if (activeRows && activeRows.length > 0) {
        if (isPausingForParts) {
          await supabase
            .from('technician_interventions')
            .update({
              outcome: 'PAUSADA_REPUESTOS',
              paused_at: nowIso,
              ...(technicianComments ? { technician_comments: technicianComments } : {}),
            })
            .in('id', activeRows.map((r) => r.id))
        } else {
          for (const row of activeRows) {
            const { data: bizDays } = await supabase.rpc('calculate_business_days', {
              p_start: row.started_at,
              p_end: nowIso,
            })

            const elapsedMinutes = Math.max(
              0,
              Math.floor((Date.now() - new Date(row.started_at).getTime()) / 60000)
            )
            const isOnTime =
              row.sla_target_minutes != null ? elapsedMinutes <= row.sla_target_minutes : null

            await supabase
              .from('technician_interventions')
              .update({
                outcome: 'COMPLETADA',
                completed_at: nowIso,
                ended_at_status: targetStateName,
                business_days_elapsed: typeof bizDays === 'number' ? bizDays : null,
                is_on_time: isOnTime,
                ...(technicianComments ? { technician_comments: technicianComments } : {}),
                ...(failureCategory ? { failure_category: failureCategory } : {}),
                ...(complexityLevel != null ? { complexity_level: complexityLevel } : {}),
              })
              .eq('id', row.id)
          }
        }
      }
    }

    // 2. Si entra a 'En diagnóstico' o 'En mantenimiento' con técnicos asignados
    if (targetStage && technicianIds.length > 0) {
      for (let i = 0; i < technicianIds.length; i++) {
        const techId = technicianIds[i]

        // Verificar si tenía una intervención pausada por repuestos en esta etapa
        const { data: pausedRow } = await supabase
          .from('technician_interventions')
          .select('id, paused_at, paused_minutes')
          .eq('equipment_id', equipmentId)
          .eq('technician_id', techId)
          .eq('stage', targetStage)
          .eq('outcome', 'PAUSADA_REPUESTOS')
          .maybeSingle()

        if (pausedRow) {
          const extraPausedMinutes = pausedRow.paused_at
            ? Math.max(0, Math.floor((Date.now() - new Date(pausedRow.paused_at).getTime()) / 60000))
            : 0

          await supabase
            .from('technician_interventions')
            .update({
              outcome: 'EN_PROGRESO',
              paused_at: null,
              paused_minutes: (pausedRow.paused_minutes ?? 0) + extraPausedMinutes,
            })
            .eq('id', pausedRow.id)
        } else {
          // Insertar nueva intervención si no existe una EN_PROGRESO
          const { data: existingActive } = await supabase
            .from('technician_interventions')
            .select('id')
            .eq('equipment_id', equipmentId)
            .eq('technician_id', techId)
            .eq('stage', targetStage)
            .eq('outcome', 'EN_PROGRESO')
            .maybeSingle()

          if (!existingActive) {
            await supabase.from('technician_interventions').insert({
              equipment_id: equipmentId,
              technician_id: techId,
              stage: targetStage,
              is_lead_technician: i === 0,
              started_from_status: previousStateName ?? null,
              assigned_at: nowIso,
              started_at: nowIso,
              outcome: 'EN_PROGRESO',
              technician_comments: technicianComments ?? null,
              failure_category: failureCategory ?? null,
              complexity_level: complexityLevel ?? null,
              created_by: userId,
            })
          }
        }
      }
    }
  } catch (err) {
    console.error('[syncTechnicianInterventions] Error no bloqueante:', err)
  }
}
