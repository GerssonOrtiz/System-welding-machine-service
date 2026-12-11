import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'
import { TechnicianPerformanceDashboard } from '@/components/stats/TechnicianPerformanceDashboard'

const ALLOWED_ROLES = new Set(['superadmin', 'admin', 'operaciones', 'visualizador'])
const EVALUATOR_ROLES = new Set(['superadmin', 'admin', 'operaciones'])

export default async function TechniciansStatsPage() {
  const supabase = await createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .single()

  if (!profile || !profile.is_active || !ALLOWED_ROLES.has(profile.role)) {
    redirect('/pizarra')
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <TechnicianPerformanceDashboard canEvaluate={EVALUATOR_ROLES.has(profile.role)} />
    </div>
  )
}
