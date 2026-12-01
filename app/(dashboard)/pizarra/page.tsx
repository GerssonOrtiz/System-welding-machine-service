// app/(dashboard)/pizarra/page.tsx
import { Suspense } from 'react'
import { createServerClient } from '@/lib/supabase/server'
import PizarraClient from '@/components/pizarra/PizarraClient'

async function PizarraContent() {
  const supabase = await createServerClient()

  const [statesRes, equipmentsRes] = await Promise.all([
    supabase
      .from('workflow_states')
      .select('id, name, color, order_index, is_terminal, is_initial')
      .order('order_index', { ascending: true }),
    supabase
      .from('equipment_with_status')
      .select('*')
      .eq('is_terminal', false)
      .order('fr_number', { ascending: false }),
  ])

  return (
    <PizarraClient
      initialStates={statesRes.data || undefined}
      initialEquipments={equipmentsRes.data || undefined}
    />
  )
}

export default function PizarraPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col justify-center items-center h-[70vh] gap-3">
          <span className="text-neon-blue animate-pulse font-mono tracking-widest text-sm uppercase">
            Inicializando Conexión Satelital de Pizarra...
          </span>
        </div>
      }
    >
      <PizarraContent />
    </Suspense>
  )
}
