// lib/workflow/engine.ts
// Motor de workflow dinámico de CABELAB v2.0
// Carga transiciones y estados desde la base de datos de Supabase para admitir modificaciones del superadmin en caliente.

import { unstable_cache } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

export type WorkflowState = Database['public']['Tables']['workflow_states']['Row']
export type WorkflowTransition = Database['public']['Tables']['workflow_transitions']['Row']
type Supabase = SupabaseClient<Database>

export const WORKFLOW_CACHE_TAG = 'workflow-config'

const getCachedWorkflowConfig = unstable_cache(
  async (): Promise<{ states: WorkflowState[]; transitions: WorkflowTransition[] }> => {
    // Cookie-less admin client so unstable_cache never touches dynamic cookies()
    const supabase = createAdminClient()
    const [statesRes, transitionsRes] = await Promise.all([
      supabase.from('workflow_states').select('*').order('order_index', { ascending: true }),
      supabase.from('workflow_transitions').select('*'),
    ])

    if (statesRes.error) {
      console.error('[WorkflowEngine] Failed to load workflow_states:', statesRes.error)
    }
    if (transitionsRes.error) {
      console.error('[WorkflowEngine] Failed to load workflow_transitions:', transitionsRes.error)
    }

    return {
      states: (statesRes.data as WorkflowState[]) || [],
      transitions: (transitionsRes.data as WorkflowTransition[]) || [],
    }
  },
  [WORKFLOW_CACHE_TAG],
  { tags: [WORKFLOW_CACHE_TAG], revalidate: 300 }
)

export class WorkflowEngine {
  /**
   * Retorna los estados y transiciones cacheados (o desde el cliente provisto si se requiere).
   */
  static async getConfig(supabase?: Supabase): Promise<{
    states: WorkflowState[]
    transitions: WorkflowTransition[]
  }> {
    if (!supabase) {
      return getCachedWorkflowConfig()
    }
    try {
      return await getCachedWorkflowConfig()
    } catch {
      const [statesRes, transitionsRes] = await Promise.all([
        supabase.from('workflow_states').select('*').order('order_index', { ascending: true }),
        supabase.from('workflow_transitions').select('*'),
      ])
      return {
        states: (statesRes.data as WorkflowState[]) || [],
        transitions: (transitionsRes.data as WorkflowTransition[]) || [],
      }
    }
  }

  /**
   * Valida si una transición es permitida para un rol dado.
   */
  static async validateTransition(
    fromStatusId: number,
    toStatusId: number,
    userRole: string,
    supabase?: Supabase
  ): Promise<{ isValid: boolean; error?: string }> {
    try {
      const { transitions } = await this.getConfig(supabase)
      const transition = transitions.find(
        (t) => t.from_state_id === fromStatusId && t.to_state_id === toStatusId
      )

      if (!transition) {
        return { isValid: false, error: 'Transición no permitida en la configuración del workflow' }
      }

      const allowedRoles = (transition as any).allowed_roles
      const isAllowed = Array.isArray(allowedRoles) && allowedRoles.includes(userRole)
      if (!isAllowed) {
        return { isValid: false, error: `Tu rol no cuenta con permisos para mover el equipo a este estado` }
      }

      return { isValid: true }
    } catch (err) {
      console.error('[WorkflowEngine.validateTransition] Error:', err)
      return { isValid: false, error: 'Error al validar transición en el servidor' }
    }
  }

  /**
   * Retorna los estados a los que se puede transicionar desde el estado actual según el rol del usuario.
   */
  static async getNextStates(
    currentStatusId: number,
    userRole: string,
    supabase?: Supabase
  ): Promise<WorkflowState[]> {
    try {
      const { states, transitions } = await this.getConfig(supabase)

      const targetStateIds = new Set(
        transitions
          .filter(
            (t) =>
              t.from_state_id === currentStatusId &&
              Array.isArray((t as any).allowed_roles) &&
              (t as any).allowed_roles.includes(userRole)
          )
          .map((t) => t.to_state_id)
      )

      if (targetStateIds.size === 0) {
        return []
      }

      return states
        .filter((s) => targetStateIds.has(s.id))
        .sort((a, b) => a.order_index - b.order_index)
    } catch (err) {
      console.error('[WorkflowEngine.getNextStates] Error:', err)
      return []
    }
  }

  /**
   * Retorna si un estado determinado es terminal.
   */
  static async isTerminal(statusId: number, supabase?: Supabase): Promise<boolean> {
    try {
      const { states } = await this.getConfig(supabase)
      const state = states.find((s) => s.id === statusId)
      return state?.is_terminal ?? false
    } catch (err) {
      console.error('[WorkflowEngine.isTerminal] Error:', err)
      return false
    }
  }
}
