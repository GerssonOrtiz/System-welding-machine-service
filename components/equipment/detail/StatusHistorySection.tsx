'use client'

import React from 'react'
import { History } from 'lucide-react'
import CollapsibleSection from './CollapsibleSection'

export interface StatusHistoryEntry {
  id?: string | number
  previous_status?: string | null
  new_status: string
  is_override?: boolean
  timestamp?: string | null
  changed_by_username?: string | null
  changed_by_role?: string | null
  notes?: string | null
  override_reason?: string | null
}

interface StatusHistorySectionProps {
  history: StatusHistoryEntry[]
  formatDate: (val?: string | null) => string
}

export default function StatusHistorySection({
  history,
  formatDate,
}: StatusHistorySectionProps) {
  return (
    <CollapsibleSection
      title="Historial de Estados"
      icon={<History size={12} />}
      badge={history.length}
    >
      <div className="space-y-2 max-h-[300px] overflow-y-auto scrollbar-thin pr-1">
        {history.length === 0 ? (
          <p className="text-xs text-text-secondary text-center py-4">
            No hay registros en el historial.
          </p>
        ) : (
          history.map((h, idx) => (
            <div
              key={h.id || idx}
              className="p-3 text-xs bg-bg-elevated/30 rounded-lg border border-border-subtle/50 space-y-1.5"
            >
              <div className="flex justify-between items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-text-secondary font-mono">
                    {h.previous_status || 'REGISTRO'}
                  </span>
                  <span className="text-neon-blue font-bold">➔</span>
                  <span className="text-neon-blue font-bold uppercase">
                    {h.new_status}
                  </span>
                  {h.is_override && (
                    <span className="text-neon-purple font-bold text-[10px]">
                      ⚠️ OVERRIDE
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-text-muted shrink-0">
                  {formatDate(h.timestamp)}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-[10px] text-text-secondary">
                <span>
                  Por: <strong className="text-text-primary">{h.changed_by_username}</strong>
                </span>
                {h.changed_by_role && (
                  <span className="px-1.5 py-0.5 rounded bg-bg-surface border border-border-subtle text-[9px] font-bold text-neon-blue uppercase">
                    {h.changed_by_role}
                  </span>
                )}
              </div>
              {(h.notes || h.override_reason) && (
                <div
                  className={`p-2 rounded text-[10px] leading-relaxed ${
                    h.is_override
                      ? 'bg-neon-purple/5 border border-neon-purple/20 text-neon-purple italic'
                      : 'bg-bg-surface/60 border border-border-subtle/80 text-text-secondary'
                  }`}
                >
                  {h.is_override ? 'Motivo: ' : 'Nota: '}
                  {h.override_reason || h.notes}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </CollapsibleSection>
  )
}
