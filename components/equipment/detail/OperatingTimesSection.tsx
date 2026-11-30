'use client'

import React from 'react'
import { Clock } from 'lucide-react'
import CollapsibleSection from './CollapsibleSection'

interface OperatingTimesSectionProps {
  isEditing: boolean
  inputCls: string
  formatDate: (val?: string | null) => string
  equipment: {
    start_diagnosis_at?: string | null
    end_diagnosis_at?: string | null
    pending_approval_at?: string | null
    approval_at?: string | null
    start_maintenance_at?: string | null
    end_maintenance_at?: string | null
    finalized_at?: string | null
  }
  editStartDiag: string
  setEditStartDiag: (v: string) => void
  editEndDiag: string
  setEditEndDiag: (v: string) => void
  editPendingAppr: string
  setEditPendingAppr: (v: string) => void
  editAppr: string
  setEditAppr: (v: string) => void
  editStartMaint: string
  setEditStartMaint: (v: string) => void
  editEndMaint: string
  setEditEndMaint: (v: string) => void
  editFinalized: string
  setEditFinalized: (v: string) => void
}

export default function OperatingTimesSection({
  isEditing,
  inputCls,
  formatDate,
  equipment,
  editStartDiag,
  setEditStartDiag,
  editEndDiag,
  setEditEndDiag,
  editPendingAppr,
  setEditPendingAppr,
  editAppr,
  setEditAppr,
  editStartMaint,
  setEditStartMaint,
  editEndMaint,
  setEditEndMaint,
  editFinalized,
  setEditFinalized,
}: OperatingTimesSectionProps) {
  return (
    <CollapsibleSection title="Tiempos Operativos" icon={<Clock size={12} />} defaultOpen={isEditing}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {/* Diagnóstico */}
        <div className="space-y-1">
          <span className="text-[10px] font-bold text-text-secondary uppercase">Inicio de Diagnóstico</span>
          {isEditing ? (
            <input type="datetime-local" value={editStartDiag} onChange={(e) => setEditStartDiag(e.target.value)} className={inputCls} />
          ) : (
            <p className="text-text-primary/80">{formatDate(equipment.start_diagnosis_at)}</p>
          )}
        </div>
        <div className="space-y-1">
          <span className="text-[10px] font-bold text-text-secondary uppercase">Fin de Diagnóstico</span>
          {isEditing ? (
            <input type="datetime-local" value={editEndDiag} onChange={(e) => setEditEndDiag(e.target.value)} className={inputCls} />
          ) : (
            <p className="text-text-primary/80">{formatDate(equipment.end_diagnosis_at)}</p>
          )}
        </div>
        {/* Pendiente aprob. / Aprobación */}
        <div className="space-y-1">
          <span className="text-[10px] font-bold text-text-secondary uppercase">Pendiente de Aprobación</span>
          {isEditing ? (
            <input type="datetime-local" value={editPendingAppr} onChange={(e) => setEditPendingAppr(e.target.value)} className={inputCls} />
          ) : (
            <p className="text-text-primary/80">{formatDate(equipment.pending_approval_at)}</p>
          )}
        </div>
        <div className="space-y-1">
          <span className="text-[10px] font-bold text-text-secondary uppercase">Aprobación</span>
          {isEditing ? (
            <input type="datetime-local" value={editAppr} onChange={(e) => setEditAppr(e.target.value)} className={inputCls} />
          ) : (
            <p className="text-text-primary/80">{formatDate(equipment.approval_at)}</p>
          )}
        </div>
        {/* Mantenimiento */}
        <div className="space-y-1">
          <span className="text-[10px] font-bold text-text-secondary uppercase">Inicio de Mantenimiento</span>
          {isEditing ? (
            <input type="datetime-local" value={editStartMaint} onChange={(e) => setEditStartMaint(e.target.value)} className={inputCls} />
          ) : (
            <p className="text-text-primary/80">{formatDate(equipment.start_maintenance_at)}</p>
          )}
        </div>
        <div className="space-y-1">
          <span className="text-[10px] font-bold text-text-secondary uppercase">Fin de Mantenimiento</span>
          {isEditing ? (
            <input type="datetime-local" value={editEndMaint} onChange={(e) => setEditEndMaint(e.target.value)} className={inputCls} />
          ) : (
            <p className="text-text-primary/80">{formatDate(equipment.end_maintenance_at)}</p>
          )}
        </div>
        {/* Finalizado */}
        <div className="space-y-1 sm:col-span-2">
          <span className="text-[10px] font-bold text-text-secondary uppercase">Finalizado / Entregado</span>
          {isEditing ? (
            <input type="datetime-local" value={editFinalized} onChange={(e) => setEditFinalized(e.target.value)} className={inputCls} />
          ) : (
            <p className="text-text-primary/80">{formatDate(equipment.finalized_at)}</p>
          )}
        </div>
      </div>
    </CollapsibleSection>
  )
}
