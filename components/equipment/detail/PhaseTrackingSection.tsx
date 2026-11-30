'use client'

import React from 'react'
import { BarChart2 } from 'lucide-react'
import CollapsibleSection from './CollapsibleSection'

interface PhaseTrackingSectionProps {
  phase1Days: number
  phase2Days: number
  phase3Days: number
  daysElapsed: number
}

export default function PhaseTrackingSection({
  phase1Days,
  phase2Days,
  phase3Days,
  daysElapsed,
}: PhaseTrackingSectionProps) {
  return (
    <CollapsibleSection title="Demora por Fases" icon={<BarChart2 size={12} />}>
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-bg-elevated/60 p-3 rounded-lg border border-border-subtle flex flex-col items-center text-center">
          <span className="text-[9px] text-text-secondary font-bold uppercase mb-1.5 leading-tight">
            Fase 1<br />Ingreso → Pendiente
          </span>
          <span className="text-lg font-mono font-bold text-neon-blue">
            {phase1Days}
            <small className="text-[9px] ml-0.5">d</small>
          </span>
        </div>
        <div className="bg-bg-elevated/60 p-3 rounded-lg border border-border-subtle flex flex-col items-center text-center">
          <span className="text-[9px] text-text-secondary font-bold uppercase mb-1.5 leading-tight">
            Fase 2<br />Eval. → Aprobación
          </span>
          <span className="text-lg font-mono font-bold text-neon-purple">
            {phase2Days}
            <small className="text-[9px] ml-0.5">d</small>
          </span>
        </div>
        <div className="bg-bg-elevated/60 p-3 rounded-lg border border-border-subtle flex flex-col items-center text-center">
          <span className="text-[9px] text-text-secondary font-bold uppercase mb-1.5 leading-tight">
            Fase 3<br />Aprob. → Entrega
          </span>
          <span className="text-lg font-mono font-bold text-emerald-400">
            {phase3Days}
            <small className="text-[9px] ml-0.5">d</small>
          </span>
        </div>
      </div>
      {/* Total días */}
      <div className="mt-3 flex items-center justify-end gap-2 text-xs">
        <span className="text-text-secondary uppercase font-semibold">Total transcurrido:</span>
        <span className="font-mono font-bold text-neon-blue text-sm">
          {daysElapsed} <small className="text-[10px]">días</small>
        </span>
      </div>
    </CollapsibleSection>
  )
}
