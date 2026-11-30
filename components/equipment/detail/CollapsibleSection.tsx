'use client'

import React, { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'

interface CollapsibleSectionProps {
  title: string
  icon?: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
  badge?: string | number
}

export default function CollapsibleSection({
  title,
  icon,
  defaultOpen = false,
  children,
  badge,
}: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="bg-bg-surface border border-border-subtle rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-bg-elevated/40 transition-colors"
      >
        <div className="flex items-center gap-2">
          {icon && <span className="text-neon-blue">{icon}</span>}
          <span className="text-[11px] font-bold uppercase tracking-widest text-text-secondary">
            {title}
          </span>
          {badge !== undefined && (
            <span className="text-[10px] font-mono bg-bg-elevated px-1.5 py-0.5 rounded text-neon-blue border border-border-subtle">
              {badge}
            </span>
          )}
        </div>
        {open ? (
          <ChevronUp size={14} className="text-text-secondary" />
        ) : (
          <ChevronDown size={14} className="text-text-secondary" />
        )}
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-border-subtle/50">
          {children}
        </div>
      )}
    </div>
  )
}
