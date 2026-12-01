// app/(dashboard)/equipos/page.tsx
import { Suspense } from 'react'
import { createServerClient } from '@/lib/supabase/server'
import { canViewAllEquipment, type UserRole } from '@/types/user'
import { ROLE_RELEVANT_STATES } from '@/types/equipment'
import EquiposClient from '@/components/equipment/EquiposClient'

async function EquiposContent() {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  let role: UserRole | null = null
  if (user) {
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', user.id)
      .single()
    role = (profile?.role as UserRole) || null
  }

  const includeDelivered = role === 'visualizador'
  const pageSize = 20

  let query = supabase
    .from('equipment_with_status')
    .select(
      'id, fr_number, client_name, brand, model, serial_number, service_type, ' +
      'current_status_id, status_name, status_color, is_terminal, date_in, days_elapsed, ' +
      'priority_level, is_priority, quote_status, parts_status, approved_parts, ' +
      'diagnosis_tech_username, maintenance_tech_username, assigned_technicians',
      { count: 'exact' }
    )

  if (role && !canViewAllEquipment(role)) {
    const relevantStates = ROLE_RELEVANT_STATES[role] || []
    query = query.in('status_name', relevantStates)
  }

  if (!includeDelivered) {
    query = query.eq('is_terminal', false)
  }

  const { data: equipments, count } = await query
    .order('date_in', { ascending: false })
    .range(0, pageSize - 1)

  const total = count || 0
  const initialEquipmentData = equipments
    ? {
        success: true,
        data: {
          equipments,
          total,
          page: 0,
          page_size: pageSize,
          total_pages: Math.ceil(total / pageSize),
        },
      }
    : undefined

  return (
    <EquiposClient
      initialEquipmentData={initialEquipmentData}
      initialIncludeDelivered={includeDelivered}
    />
  )
}

export default function EquiposPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center py-20">
          <span className="text-neon-blue animate-pulse font-mono text-xs uppercase tracking-widest">
            Cargando lista de equipos...
          </span>
        </div>
      }
    >
      <EquiposContent />
    </Suspense>
  )
}
