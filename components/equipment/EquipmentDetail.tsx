// components/equipment/EquipmentDetail.tsx
'use client'

import React, { useState } from 'react'
import dynamic from 'next/dynamic'
import * as Dialog from '@radix-ui/react-dialog'
import { toast } from 'sonner'
import {
  ChevronDown,
  ChevronUp,
  QrCode,
  Pencil,
  Save,
  X,
  Zap,
  Clock,
  BarChart2,
  History,
  FileText,
  ExternalLink,
  Dna,
  User,
  Wrench,
  Package,
  Mail,
  CheckCircle2,
  Circle,
  Loader2,
  MessageSquare,
} from 'lucide-react'
import { useEquipmentDetail } from '@/hooks/useEquipmentList'
import { useUser } from '@/hooks/useUser'
import {
  canEditInitialEquipment,
  canCreateEquipment,
  canManageParts,
  canManageOperations,
} from '@/types/user'
import CollapsibleSection from './detail/CollapsibleSection'
import OperatingTimesSection from './detail/OperatingTimesSection'
import PhaseTrackingSection from './detail/PhaseTrackingSection'
import StatusHistorySection from './detail/StatusHistorySection'
import StatusBadge from './StatusBadge'
import ClientSelector from './ClientSelector'
import BrandSelector from './BrandSelector'

const StatusChangeModal = dynamic(() => import('./StatusChangeModal'), { ssr: false })
const QRPrintModal = dynamic(() => import('./QRPrintModal'), { ssr: false })
const ModalEntregaRepuestos = dynamic(() => import('./modals/ModalEntregaRepuestos'), { ssr: false })
const ModalDevolucionRepuestos = dynamic(() => import('./modals/ModalDevolucionRepuestos'), { ssr: false })
import { Undo2 } from 'lucide-react'
import {
  PARTS_STATUS_LABELS,
  PARTS_STATUS_COLORS,
  QUOTE_STATUS_LABELS,
  QUOTE_STATUS_COLORS,
  type PartsStatus,
  type QuoteStatus,
  type ApprovedPartItem,
} from '@/types/equipment'

interface EquipmentDetailProps {
  isOpen: boolean
  onClose: () => void
  equipmentId: string | null
  initialEquipment?: any
  onStatusUpdated?: () => void
}

export default function EquipmentDetail({
  isOpen,
  onClose,
  equipmentId,
  initialEquipment,
  onStatusUpdated,
}: EquipmentDetailProps) {
  const { user, profile, role } = useUser()
  const { equipment, history, nextStates, canAdvance, isLoading, isValidating, mutate } = useEquipmentDetail(equipmentId, initialEquipment)
  const [activeTab, setActiveTab] = useState<'main' | 'parts' | 'comments' | 'history'>('main')
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false)
  const [isQrModalOpen, setIsQrModalOpen] = useState(false)
  const [isPartsModalOpen, setIsPartsModalOpen] = useState(false)
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false)
  const [togglingServiceId, setTogglingServiceId] = useState<string | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  // Edit fields state
  const [editPriorityLevel, setEditPriorityLevel] = useState(0)
  const [editFr, setEditFr] = useState('')
  const [editClientName, setEditClientName] = useState('')
  const [editBrand, setEditBrand] = useState('')
  const [editModel, setEditModel] = useState('')
  const [editSerial, setEditSerial] = useState('')
  const [editReportNumber, setEditReportNumber] = useState('')
  const [editReportUrl, setEditReportUrl] = useState('')
  const [editServiceReportUrl, setEditServiceReportUrl] = useState('')
  const [editVrdCertificateUrl, setEditVrdCertificateUrl] = useState('')
  const [editServiceType, setEditServiceType] = useState('')
  const [editDateIn, setEditDateIn] = useState('')
  const [editClientReport, setEditClientReport] = useState('')
  const [editAccessories, setEditAccessories] = useState('')
  const [editConditionIn, setEditConditionIn] = useState('')
  const [editObservations, setEditObservations] = useState('')
  const [editResendEmail, setEditResendEmail] = useState(false)

  // Operational timestamps states
  const [editStartDiag, setEditStartDiag] = useState('')
  const [editEndDiag, setEditEndDiag] = useState('')
  const [editPendingAppr, setEditPendingAppr] = useState('')
  const [editAppr, setEditAppr] = useState('')
  const [editStartMaint, setEditStartMaint] = useState('')
  const [editEndMaint, setEditEndMaint] = useState('')
  const [editFinalized, setEditFinalized] = useState('')

  if (!equipmentId) return null

  const handleStatusChangeSuccess = () => {
    mutate()
    if (onStatusUpdated) onStatusUpdated()
  }

  const handleToggleService = async (serviceId: string, currentCompleted: boolean) => {
    const newCompleted = !currentCompleted
    setTogglingServiceId(serviceId)
    try {
      await mutate(
        async (current: any) => {
          const res = await fetch(`/api/equipment/${equipmentId}/toggle-service`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              serviceId,
              completed: newCompleted,
            }),
          })
          const data = await res.json()
          if (!res.ok || !data.success) {
            throw new Error(data.error || 'No se pudo actualizar el servicio')
          }
          const currentParts = current?.data?.equipment?.approved_parts || []
          const updatedParts = currentParts.map((item: any) =>
            item.id === serviceId
              ? { ...item, completed: newCompleted, completed_at: newCompleted ? new Date().toISOString() : null }
              : item
          )
          return current?.data?.equipment
            ? {
                ...current,
                data: {
                  ...current.data,
                  equipment: {
                    ...current.data.equipment,
                    approved_parts: updatedParts,
                  },
                },
              }
            : current
        },
        {
          optimisticData: (current: any) => {
            if (!current?.data?.equipment) return current
            const currentParts = current.data.equipment.approved_parts || []
            return {
              ...current,
              data: {
                ...current.data,
                equipment: {
                  ...current.data.equipment,
                  approved_parts: currentParts.map((item: any) =>
                    item.id === serviceId
                      ? { ...item, completed: newCompleted, completed_at: newCompleted ? new Date().toISOString() : null }
                      : item
                  ),
                },
              },
            }
          },
          rollbackOnError: true,
          revalidate: true,
        }
      )
      toast.success(newCompleted ? 'Servicio marcado como completado' : 'Servicio marcado como pendiente')
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || 'Error al actualizar el servicio')
    } finally {
      setTogglingServiceId(null)
    }
  }

  const [isUpdatingQuote, setIsUpdatingQuote] = useState(false)

  const handleUpdateQuoteStatus = async (newQuoteStatus: QuoteStatus) => {
    setIsUpdatingQuote(true)
    try {
      await mutate(
        async (current: any) => {
          const res = await fetch(`/api/equipment/${equipmentId}/update-quote-status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ quote_status: newQuoteStatus }),
          })
          const data = await res.json()
          if (!res.ok || !data.success) {
            throw new Error(data.error || 'Error al actualizar el estado de cotización')
          }
          return current?.data?.equipment
            ? {
                ...current,
                data: {
                  ...current.data,
                  equipment: {
                    ...current.data.equipment,
                    quote_status: newQuoteStatus,
                  },
                },
              }
            : current
        },
        {
          optimisticData: (current: any) => {
            if (!current?.data?.equipment) return current
            return {
              ...current,
              data: {
                ...current.data,
                equipment: {
                  ...current.data.equipment,
                  quote_status: newQuoteStatus,
                },
              },
            }
          },
          rollbackOnError: true,
          revalidate: true,
        }
      )
      toast.success(`Estado de cotización: ${QUOTE_STATUS_LABELS[newQuoteStatus]}`)
      if (onStatusUpdated) onStatusUpdated()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || 'Error al actualizar el estado de cotización')
    } finally {
      setIsUpdatingQuote(false)
    }
  }

  const formatToLocalISO = (dateStr: string | null) => {
    if (!dateStr) return ''
    try {
      const d = new Date(dateStr)
      const offset = d.getTimezoneOffset()
      const localDate = new Date(d.getTime() - offset * 60 * 1000)
      return localDate.toISOString().slice(0, 16)
    } catch {
      return ''
    }
  }

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '-'
    return new Date(dateStr).toLocaleString('es-PE', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const isSuperadmin = role === 'superadmin'
  const isRecepcion = role === 'recepcion'
  const isInitialState = equipment?.status_name === 'En espera de diagnóstico' || equipment?.is_initial === true
  const canEdit = isSuperadmin || role === 'admin' || (role === 'recepcion' && isInitialState)

  const startEditMode = () => {
    if (!equipment) return
    setEditFr(equipment.fr_number || '')
    setEditClientName(equipment.client_name || '')
    setEditBrand(equipment.brand || '')
    setEditModel(equipment.model || '')
    setEditSerial(equipment.serial_number || '')
    setEditReportNumber(equipment.report_number || '')
    setEditReportUrl((equipment as any).report_url || '')
    setEditServiceReportUrl((equipment as any).service_report_url || '')
    setEditVrdCertificateUrl((equipment as any).vrd_certificate_url || '')
    setEditServiceType(equipment.service_type || 'REVISION_GENERAL')
    setEditPriorityLevel(equipment.priority_level || (equipment.is_priority ? 1 : 0))
    if (equipment.date_in) {
      try {
        const d = new Date(equipment.date_in)
        const offset = d.getTimezoneOffset()
        const localDate = new Date(d.getTime() - offset * 60 * 1000)
        setEditDateIn(localDate.toISOString().slice(0, 16))
      } catch {
        setEditDateIn('')
      }
    } else {
      setEditDateIn('')
    }
    setEditClientReport(equipment.client_report || '')
    setEditAccessories(equipment.accessories || '')
    setEditConditionIn(equipment.condition_in || '')
    setEditObservations(equipment.additional_observations || '')
    setEditResendEmail(false)
    setEditStartDiag(formatToLocalISO(equipment.start_diagnosis_at))
    setEditEndDiag(formatToLocalISO(equipment.end_diagnosis_at))
    setEditPendingAppr(formatToLocalISO(equipment.pending_approval_at))
    setEditAppr(formatToLocalISO(equipment.approval_at))
    setEditStartMaint(formatToLocalISO(equipment.start_maintenance_at))
    setEditEndMaint(formatToLocalISO(equipment.end_maintenance_at))
    setEditFinalized(formatToLocalISO(equipment.finalized_at))
    setIsEditing(true)
  }

  const handleSaveEdit = async () => {
    setIsSaving(true)
    try {
      const res = await fetch(`/api/equipment/${equipmentId}/update`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fr_number: editFr,
          client_name: editClientName,
          brand: editBrand,
          model: editModel,
          serial_number: editSerial,
          report_number: editReportNumber,
          report_url: editReportUrl,
          service_report_url: editServiceReportUrl,
          vrd_certificate_url: editVrdCertificateUrl,
          service_type: editServiceType,
          priority_level: editPriorityLevel,
          is_priority: editPriorityLevel > 0,
          date_in: editDateIn ? new Date(editDateIn).toISOString() : undefined,
          client_report: editClientReport,
          accessories: editAccessories,
          condition_in: editConditionIn,
          additional_observations: editObservations,
          resend_email: editResendEmail,
          start_diagnosis_at: editStartDiag ? new Date(editStartDiag).toISOString() : null,
          end_diagnosis_at: editEndDiag ? new Date(editEndDiag).toISOString() : null,
          pending_approval_at: editPendingAppr ? new Date(editPendingAppr).toISOString() : null,
          approval_at: editAppr ? new Date(editAppr).toISOString() : null,
          start_maintenance_at: editStartMaint ? new Date(editStartMaint).toISOString() : null,
          end_maintenance_at: editEndMaint ? new Date(editEndMaint).toISOString() : null,
          finalized_at: editFinalized ? new Date(editFinalized).toISOString() : null,
        }),
      })

      const resData = await res.json()
      if (!res.ok || !resData.success) {
        throw new Error(resData.error || 'No se pudo actualizar el equipo')
      }

      if (resData.warning) {
        toast.warning(resData.warning)
      } else if (resData.emailSent) {
        toast.success('Equipo actualizado y correo de ingreso reenviado con éxito')
      } else {
        toast.success('Información del equipo actualizada con éxito')
      }

      setIsEditing(false)
      mutate()
      if (onStatusUpdated) onStatusUpdated()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || 'Error al guardar cambios')
    } finally {
      setIsSaving(false)
    }
  }

  const priorityLevel = equipment?.priority_level || (equipment?.is_priority ? 1 : 0)
  const GENERIC_SERIALS = ['N/S', 'S/N', 'N/A', 'SIN SERIE', 'SIN N/S', '-', '.']
  const hasValidSerial =
    Boolean(equipment?.serial_number?.trim()) &&
    !GENERIC_SERIALS.includes((equipment?.serial_number || '').trim().toUpperCase())

  // Input style shared
  const inputCls =
    'bg-bg-elevated border border-border-subtle rounded px-2.5 py-1.5 text-xs focus:border-neon-blue focus:outline-none text-text-primary w-full'

  return (
    <>
      <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/80 backdrop-blur-md z-40 transition-opacity" />
          <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[840px] max-h-[92vh] overflow-y-auto glass-modal border border-amber-border/40 rounded-xl shadow-glass z-40 font-sans text-text-forge animate-glass-in scrollbar-thin">

            {/* ── Cabecera fija ── */}
            <div className="sticky top-0 z-10 glass-sidebar border-b border-amber-border/30 px-6 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <FileText size={16} className="text-amber-glow shrink-0" />
                <Dialog.Title className="text-base font-bold text-amber-glow truncate">
                  {equipment?.fr_number || 'Cargando...'}
                </Dialog.Title>
                {priorityLevel > 0 && (
                  <span className="shrink-0 bg-amber-ghost border border-amber-border text-amber-glow text-[10px] font-bold px-2 py-0.5 rounded-full shadow-vip-amber animate-amber-pulse">
                    {Array(priorityLevel).fill('⭐').join('')} VIP {priorityLevel}
                  </span>
                )}
                {equipment && <StatusBadge status={equipment.status_name} color={equipment.status_color} />}
                {/* Badge de estado de repuestos — visible cuando hay approved_parts */}
                {equipment && (equipment as any).approved_parts && (equipment as any).approved_parts.length > 0 && (() => {
                  const ps = ((equipment as any).parts_status ?? 'SIN_REPUESTOS') as PartsStatus
                  const colors = PARTS_STATUS_COLORS[ps] ?? PARTS_STATUS_COLORS['SIN_REPUESTOS']
                  const label = PARTS_STATUS_LABELS[ps] ?? 'Sin repuestos'
                  return (
                    <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 ${colors.bg} ${colors.text} ${colors.border}`}>
                      <Package size={9} />
                      {label}
                    </span>
                  )
                })()}
                {/* Badge de estado de cotización (Recepción) */}
                {equipment && (() => {
                  const qs = ((equipment as any).quote_status ?? 'PENDIENTE') as QuoteStatus
                  const colors = QUOTE_STATUS_COLORS[qs] ?? QUOTE_STATUS_COLORS['PENDIENTE']
                  const label = QUOTE_STATUS_LABELS[qs] ?? 'Pendiente de Cotización'
                  return (
                    <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 ${colors.bg} ${colors.text} ${colors.border}`}>
                      {label}
                    </span>
                  )
                })()}
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-text-forge-mid hover:text-text-forge hover:bg-amber-ghost/40 transition-colors shrink-0"
                aria-label="Cerrar"
              >
                <X size={16} />
              </button>
            </div>

            {/* ── Cuerpo ── */}
            <div className="px-6 py-5">
              {isLoading ? (
                <div className="flex justify-center items-center py-16">
                  <span className="text-amber-glow animate-pulse font-mono tracking-widest uppercase text-sm">
                    Cargando detalles...
                  </span>
                </div>
              ) : !equipment ? (
                <div className="text-center py-16">
                  <p className="text-red-400 font-semibold">No se pudo cargar la información del equipo.</p>
                </div>
              ) : (
                <div className="space-y-4">

                  {/* ── Pestañas de Navegación ── */}
                  <div className="flex items-center gap-1 border-b border-white/[0.08] pb-0.5 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setActiveTab('main')}
                      className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap ${
                        activeTab === 'main'
                          ? 'border-amber-core text-amber-glow'
                          : 'border-transparent text-text-forge-mid hover:text-text-forge'
                      }`}
                    >
                      Información Principal
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('parts')}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap ${
                        activeTab === 'parts'
                          ? 'border-amber-core text-amber-glow'
                          : 'border-transparent text-text-forge-mid hover:text-text-forge'
                      }`}
                    >
                      <span>Control de Repuestos</span>
                      {(equipment as any).approved_parts?.length > 0 && (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-amber-ghost text-amber-glow border border-amber-border/40">
                          {(equipment as any).approved_parts.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('comments')}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap ${
                        activeTab === 'comments'
                          ? 'border-amber-core text-amber-glow'
                          : 'border-transparent text-text-forge-mid hover:text-text-forge'
                      }`}
                    >
                      <span>Observaciones y Comentarios</span>
                      {history.filter((h: any) => h.notes || h.override_reason).length > 0 && (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-amber-ghost text-amber-glow border border-amber-border/40">
                          {history.filter((h: any) => h.notes || h.override_reason).length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap ${
                        activeTab === 'history'
                          ? 'border-amber-core text-amber-glow'
                          : 'border-transparent text-text-forge-mid hover:text-text-forge'
                      }`}
                    >
                      <span>Historial y Tiempos</span>
                      {isValidating && (
                        <Loader2 size={11} className="animate-spin text-amber-glow/70" />
                      )}
                    </button>
                  </div>

                  {activeTab === 'main' && (
                    <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="flex flex-wrap gap-2 items-center justify-end">
                    <button
                      type="button"
                      onClick={() => setIsQrModalOpen(true)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neon-blue/60 text-neon-blue hover:bg-neon-blue/10 text-xs font-bold uppercase transition-all"
                    >
                      <QrCode size={13} />
                      Etiqueta QR
                    </button>

                    {canEdit && (
                      <>
                        <button
                          onClick={isEditing ? handleSaveEdit : startEditMode}
                          disabled={isSaving}
                          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-bold uppercase transition-all ${
                            isEditing
                              ? 'bg-emerald-600 hover:shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                              : 'bg-neon-purple/70 border border-neon-purple hover:bg-neon-purple/90'
                          }`}
                        >
                          {isEditing ? (
                            <><Save size={13} />{isSaving ? 'Guardando...' : 'Guardar Cambios'}</>
                          ) : (
                            <><Pencil size={13} />Editar Ficha</>
                          )}
                        </button>
                        {isEditing && (
                          <button
                            onClick={() => setIsEditing(false)}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-bg-surface border border-border-subtle text-text-primary text-xs font-bold uppercase transition-all hover:bg-bg-elevated"
                          >
                            <X size={13} />
                            Cancelar
                          </button>
                        )}
                      </>
                    )}

                  {/* Botón dedicado para Logística: Registrar Entrega de Repuestos */}
                    {role && canManageParts(role) &&
                      (equipment as any).approved_parts &&
                      (equipment as any).approved_parts.length > 0 &&
                      !isEditing && (
                        <button
                          onClick={() => setIsPartsModalOpen(true)}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neon-blue/50 text-neon-blue hover:bg-neon-blue/10 text-xs font-bold uppercase transition-all"
                        >
                          <Package size={13} />
                          Registrar Entrega de Repuestos
                        </button>
                      )}

                    {/* Botón dedicado para Operaciones: Devolver / Rebotar Repuestos a Almacén */}
                    {role && canManageOperations(role) &&
                      (equipment as any).approved_parts &&
                      (equipment as any).approved_parts.some((p: any) => (p.cantidad_entregada || 0) > 0) &&
                      !isEditing && (
                        <button
                          onClick={() => setIsReturnModalOpen(true)}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs font-bold uppercase transition-all"
                        >
                          <Undo2 size={13} />
                          Devolver Repuesto
                        </button>
                      )}

                    {/* Selector de Estado Paralelo de Cotización para Recepción / Admin */}
                    {role && canCreateEquipment(role) && !isEditing && (
                      <div className="flex items-center gap-1.5 bg-bg-elevated/40 border border-amber-border/30 rounded-lg px-2.5 py-1">
                        <span className="text-[10px] font-bold text-text-forge-mid uppercase tracking-wider">
                          Cotización:
                        </span>
                        <select
                          disabled={isUpdatingQuote}
                          value={((equipment as any).quote_status as QuoteStatus) || 'PENDIENTE'}
                          onChange={(e) => handleUpdateQuoteStatus(e.target.value as QuoteStatus)}
                          className="bg-bg-elevated border border-border-subtle rounded text-[11px] font-bold text-amber-glow py-1 px-1.5 focus:border-amber-glow focus:outline-none cursor-pointer"
                        >
                          <option value="PENDIENTE">PENDIENTE DE COTIZACIÓN</option>
                          <option value="EN_COTIZACION">COTIZANDO (EN PROCESO)</option>
                          <option value="COTIZACION_LISTA">COTIZACIÓN LISTA</option>
                        </select>
                      </div>
                    )}

                    {(canAdvance || isSuperadmin) && !isEditing && (
                      <button
                        onClick={() => setIsStatusModalOpen(true)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-electric text-white text-xs font-bold uppercase hover:shadow-neon-blue hover:brightness-110 transition-all"
                      >
                        <Zap size={13} />
                        {isSuperadmin ? 'Cambiar / Forzar Estado' : 'Avanzar Estado'}
                      </button>
                    )}
                  </div>

                  {/* ── Sección: Datos del Equipo ── */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                    {/* Columna izq: Identificación */}
                    <div className="rounded-lg border border-border-subtle bg-bg-elevated/10 p-4 space-y-3">
                      <h3 className="text-xs font-bold text-neon-blue uppercase tracking-wider flex items-center gap-1.5 border-b border-border-subtle/50 pb-2">
                        <FileText size={12} /> Identificación
                      </h3>
                      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2.5 text-xs items-center">

                        <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Ficha (FR):</span>
                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <input type="text" value={editFr} onChange={(e) => setEditFr(e.target.value)} className={inputCls} />
                            <select
                              value={editPriorityLevel}
                              onChange={(e) => setEditPriorityLevel(parseInt(e.target.value))}
                              className="bg-bg-elevated border border-neon-purple/20 text-neon-purple text-[10px] font-bold px-2 py-1.5 rounded focus:outline-none shrink-0"
                            >
                              <option value={0}>Regular</option>
                              <option value={1}>⭐ VIP 1</option>
                              <option value={2}>⭐⭐ VIP 2</option>
                              <option value={3}>⭐⭐⭐ VIP 3</option>
                            </select>
                          </div>
                        ) : (
                          <span className="font-mono font-bold text-neon-blue uppercase">{equipment.fr_number}</span>
                        )}

                        <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Cliente:</span>
                        {isEditing ? (
                          <ClientSelector value={editClientName} onChange={(val) => setEditClientName(val)} />
                        ) : (
                          <span className="font-medium">{equipment.client_name}</span>
                        )}

                        <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Servicio:</span>
                        {isEditing ? (
                          <select value={editServiceType} onChange={(e) => setEditServiceType(e.target.value)} className={inputCls}>
                            <option value="GARANTIA_CABELAB">GARANTÍA CABELAB</option>
                            <option value="GARANTIA_ESAB">GARANTÍA ESAB</option>
                            <option value="REVISION_GENERAL">REVISIÓN GENERAL</option>
                          </select>
                        ) : (
                          <span className="font-mono text-[11px] text-neon-purple font-semibold">{equipment.service_type}</span>
                        )}

                        <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Ingreso:</span>
                        {isEditing ? (
                          <input type="datetime-local" value={editDateIn} onChange={(e) => setEditDateIn(e.target.value)} className={inputCls} />
                        ) : (
                          <span className="font-mono text-[11px]">{formatDate(equipment.date_in)}</span>
                        )}
                      </div>
                    </div>

                    {/* Columna der: Equipo */}
                    <div className="rounded-lg border border-border-subtle bg-bg-elevated/10 p-4 space-y-3">
                      <h3 className="text-xs font-bold text-neon-blue uppercase tracking-wider flex items-center gap-1.5 border-b border-border-subtle/50 pb-2">
                        <Wrench size={12} /> Equipo
                      </h3>
                      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2.5 text-xs items-center">

                        <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Marca:</span>
                        {isEditing ? (
                          <BrandSelector value={editBrand} onChange={(val) => setEditBrand(val)} />
                        ) : (
                          <span className="font-medium">{equipment.brand}</span>
                        )}

                        <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Modelo:</span>
                        {isEditing ? (
                          <input type="text" value={editModel} onChange={(e) => setEditModel(e.target.value)} className={inputCls} />
                        ) : (
                          <span className="font-medium">{equipment.model}</span>
                        )}

                        <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">N° Serie:</span>
                        {isEditing ? (
                          <input type="text" value={editSerial} onChange={(e) => setEditSerial(e.target.value)} className={`${inputCls} font-mono`} />
                        ) : (
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono">{equipment.serial_number || '-'}</span>
                            {hasValidSerial && (
                              <a
                                href={`/dna?s=${encodeURIComponent(equipment.serial_number!)}`}
                                className="flex items-center gap-1 text-[9px] bg-neon-purple/10 border border-neon-purple/30 text-neon-purple px-1.5 py-0.5 rounded hover:bg-neon-purple/20 transition-colors font-bold uppercase"
                                title="Ver Historial Clínico (DNA)"
                              >
                                <Dna size={9} /> DNA
                              </a>
                            )}
                          </div>
                        )}

                        {/* N° Informe y enlace PDF */}
                        {isEditing ? (
                          !isRecepcion && (
                            <>
                              <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">N° Informe:</span>
                              <input type="text" value={editReportNumber} onChange={(e) => setEditReportNumber(e.target.value)} placeholder="Ej: INF-001" className={`${inputCls} font-mono`} />
                              <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Enlace PDF:</span>
                              <input type="url" value={editReportUrl} onChange={(e) => setEditReportUrl(e.target.value)} placeholder="https://drive.google.com/..." className={`${inputCls} font-mono`} />
                              <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Informe Servicio:</span>
                              <input type="url" value={editServiceReportUrl} onChange={(e) => setEditServiceReportUrl(e.target.value)} placeholder="https://drive.google.com/..." className={`${inputCls} font-mono`} />
                              <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Certificado VRD:</span>
                              <input type="url" value={editVrdCertificateUrl} onChange={(e) => setEditVrdCertificateUrl(e.target.value)} placeholder="https://drive.google.com/..." className={`${inputCls} font-mono`} />
                            </>
                          )
                        ) : (
                          <>
                            {equipment.report_number && !equipment.report_number.startsWith('INT-') && (
                              <>
                                <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">N° Informe:</span>
                                <span className="font-mono text-neon-blue font-semibold">{equipment.report_number}</span>
                              </>
                            )}
                            {(equipment as any).report_url && (
                              <>
                                <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Informe Diagnóstico:</span>
                                <a
                                  href={(equipment as any).report_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-neon-blue/10 border border-neon-blue/30 text-neon-blue hover:bg-neon-blue/20 font-bold text-[11px] transition-colors"
                                >
                                  <FileText size={11} /> Ver Diagnóstico <ExternalLink size={10} />
                                </a>
                              </>
                            )}
                            {(equipment as any).service_report_url && (
                              <>
                                <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Informe Servicio:</span>
                                <a
                                  href={(equipment as any).service_report_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 font-bold text-[11px] transition-colors"
                                >
                                  <FileText size={11} /> Ver Informe Servicio <ExternalLink size={10} />
                                </a>
                              </>
                            )}
                            {(equipment as any).vrd_certificate_url && (
                              <>
                                <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Certificado VRD:</span>
                                <a
                                  href={(equipment as any).vrd_certificate_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-purple-500/10 border border-purple-500/30 text-purple-400 hover:bg-purple-500/20 font-bold text-[11px] transition-colors"
                                >
                                  <FileText size={11} /> Ver Certificado VRD <ExternalLink size={10} />
                                </a>
                              </>
                            )}
                            {/* Estado paralelo de Cotización */}
                            <span className="text-text-secondary font-semibold uppercase whitespace-nowrap">Cotización:</span>
                            {(() => {
                              const qs = ((equipment as any).quote_status ?? 'PENDIENTE') as QuoteStatus
                              const colors = QUOTE_STATUS_COLORS[qs] ?? QUOTE_STATUS_COLORS['PENDIENTE']
                              const label = QUOTE_STATUS_LABELS[qs] ?? 'Pendiente de Cotización'
                              return (
                                <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-bold border ${colors.bg} ${colors.text} ${colors.border}`}>
                                  {label}
                                </span>
                              )
                            })()}
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* ── Personal Asignado ── */}
                  <div className="rounded-lg border border-border-subtle bg-bg-elevated/10 px-4 py-3 flex items-center gap-3 flex-wrap">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-text-secondary uppercase tracking-wider shrink-0">
                      <User size={12} /> Técnicos:
                    </span>
                    {equipment.assigned_technicians && equipment.assigned_technicians.length > 0 ? (
                      equipment.assigned_technicians.map((tech: string, idx: number) => (
                        <span key={idx} className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-neon-blue/10 border border-neon-blue/20 text-neon-blue uppercase">
                          {tech}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-text-muted italic">Sin personal asignado</span>
                    )}
                  </div>

                  {/* ── Observaciones y Reportes — siempre visibles si tienen contenido ── */}
                  {(equipment.client_report || equipment.accessories || equipment.condition_in || equipment.additional_observations || isEditing) && (
                    <CollapsibleSection
                      title="Observaciones y Reportes"
                      icon={<FileText size={12} />}
                      defaultOpen={isEditing || !!(equipment.client_report || equipment.additional_observations)}
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Falla Reportada por Cliente</span>
                          {isEditing ? (
                            <textarea value={editClientReport} onChange={(e) => setEditClientReport(e.target.value)} rows={3} className="w-full bg-bg-elevated border border-border-subtle rounded-lg p-2.5 text-xs focus:border-neon-blue focus:outline-none text-text-primary resize-none" />
                          ) : (
                            <p className="text-xs text-text-primary/80 whitespace-pre-wrap leading-relaxed">{equipment.client_report || <span className="text-text-muted italic">Ninguno</span>}</p>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Accesorios Incluidos</span>
                          {isEditing ? (
                            <textarea value={editAccessories} onChange={(e) => setEditAccessories(e.target.value)} rows={3} className="w-full bg-bg-elevated border border-border-subtle rounded-lg p-2.5 text-xs focus:border-neon-blue focus:outline-none text-text-primary resize-none" />
                          ) : (
                            <p className="text-xs text-text-primary/80 whitespace-pre-wrap leading-relaxed">{equipment.accessories || <span className="text-text-muted italic">Ninguno</span>}</p>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Condición Física de Ingreso</span>
                          {isEditing ? (
                            <textarea value={editConditionIn} onChange={(e) => setEditConditionIn(e.target.value)} rows={3} className="w-full bg-bg-elevated border border-border-subtle rounded-lg p-2.5 text-xs focus:border-neon-blue focus:outline-none text-text-primary resize-none" />
                          ) : (
                            <p className="text-xs text-text-primary/80 whitespace-pre-wrap leading-relaxed">{equipment.condition_in || <span className="text-text-muted italic">Ninguna</span>}</p>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Observaciones Técnicas</span>
                          {isEditing ? (
                            <textarea value={editObservations} onChange={(e) => setEditObservations(e.target.value)} rows={3} className="w-full bg-bg-elevated border border-border-subtle rounded-lg p-2.5 text-xs focus:border-neon-blue focus:outline-none text-text-primary resize-none" />
                          ) : (
                            <p className="text-xs text-neon-blue/90 whitespace-pre-wrap leading-relaxed">{equipment.additional_observations || <span className="text-text-muted italic not-italic text-text-muted">Ninguna</span>}</p>
                          )}
                        </div>
                      </div>

                      {/* Casilla de reenvío de correo de ingreso */}
                      {isEditing && isInitialState && (
                        <div className="mt-4 pt-3 border-t border-border-subtle/50 flex items-start gap-3 bg-neon-blue/5 border border-neon-blue/20 rounded-lg p-3">
                          <input
                            type="checkbox"
                            id="edit-resend-email"
                            checked={editResendEmail}
                            onChange={(e) => setEditResendEmail(e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded border-border-subtle bg-bg-elevated text-neon-blue focus:ring-neon-blue/40 cursor-pointer"
                          />
                          <label htmlFor="edit-resend-email" className="text-xs cursor-pointer select-none">
                            <span className="font-bold text-text-primary flex items-center gap-1.5">
                              <Mail size={13} className="text-neon-blue" /> Enviar correo de rectificación de datos
                            </span>
                            <span className="block text-[11px] text-text-secondary mt-0.5">
                              Envía nuevamente el correo oficial de ingreso a los destinatarios configurados con los datos actualizados del equipo.
                            </span>
                          </label>
                        </div>
                      )}
                    </CollapsibleSection>
                  )}

                  </div>
                  )}

                  {/* ── Tiempos Operativos y Fases (Pestaña Historial y Tiempos) ── */}
                  {activeTab === 'history' && (
                    <div className="space-y-4 animate-in fade-in duration-150">
                      {(!isEditing || !isRecepcion) && (
                        <OperatingTimesSection
                          isEditing={isEditing}
                          inputCls={inputCls}
                          formatDate={formatDate}
                          equipment={equipment}
                          editStartDiag={editStartDiag}
                          setEditStartDiag={setEditStartDiag}
                          editEndDiag={editEndDiag}
                          setEditEndDiag={setEditEndDiag}
                          editPendingAppr={editPendingAppr}
                          setEditPendingAppr={setEditPendingAppr}
                          editAppr={editAppr}
                          setEditAppr={setEditAppr}
                          editStartMaint={editStartMaint}
                          setEditStartMaint={setEditStartMaint}
                          editEndMaint={editEndMaint}
                          setEditEndMaint={setEditEndMaint}
                          editFinalized={editFinalized}
                          setEditFinalized={setEditFinalized}
                        />
                      )}

                      <PhaseTrackingSection
                        phase1Days={equipment.phase_1_days}
                        phase2Days={equipment.phase_2_days}
                        phase3Days={equipment.phase_3_days}
                        daysElapsed={equipment.days_elapsed}
                      />
                    </div>
                  )}

                  {/* ── Control de Repuestos (Pestaña Control de Repuestos) ── */}
                  {activeTab === 'parts' && (!(equipment as any).approved_parts || (equipment as any).approved_parts.length === 0) && (
                    <div className="glass-card border border-white/[0.08] rounded-xl p-8 text-center text-xs text-text-forge-mid">
                      No hay repuestos o servicios aprobados registrados para este equipo.
                    </div>
                  )}
                  {activeTab === 'parts' && (equipment as any).approved_parts && (equipment as any).approved_parts.length > 0 && (() => {
                    const approvedParts = (equipment as any).approved_parts as ApprovedPartItem[]
                    const ps = ((equipment as any).parts_status ?? 'SIN_REPUESTOS') as PartsStatus
                    const colors = PARTS_STATUS_COLORS[ps] ?? PARTS_STATUS_COLORS['SIN_REPUESTOS']

                    // Separación de repuestos según la etapa (DIAGNOSTICO vs SERVICIO)
                    // y división clara entre Repuestos Físicos (Logística) y Servicios de Taller (Operaciones)
                    const diagParts = approvedParts.filter(p => p.etapa === 'DIAGNOSTICO' && p.tipo !== 'SERVICIO')
                    const servicePhysicalParts = approvedParts.filter(p => p.etapa !== 'DIAGNOSTICO' && p.tipo !== 'SERVICIO')
                    const serviceLaborItems = approvedParts.filter(p => p.tipo === 'SERVICIO')
                    const canOperateServices = role ? canManageOperations(role) : false

                    const renderPartsTable = (partsList: ApprovedPartItem[], emptyMessage: string) => {
                      if (partsList.length === 0) {
                        return (
                          <div className="py-2.5 px-3 text-center text-[11px] text-text-muted italic bg-bg-elevated/10 rounded-lg border border-border-subtle/40">
                            {emptyMessage}
                          </div>
                        )
                      }
                      return (
                        <div className="rounded-lg border border-border-subtle overflow-hidden">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-bg-elevated/40 text-[10px] font-bold text-text-muted uppercase tracking-wider">
                                <th className="px-3 py-2 text-left">Repuesto</th>
                                <th className="px-3 py-2 text-center">F. Llegada</th>
                                <th className="px-3 py-2 text-center">Solicitado</th>
                                <th className="px-3 py-2 text-center">Entregado</th>
                                <th className="px-3 py-2 text-center">Saldo</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border-subtle/50">
                              {partsList.map((part, idx) => {
                                const saldo = part.cantidad_solicitada - (part.cantidad_entregada || 0)
                                return (
                                  <tr key={part.id || idx} className="hover:bg-bg-elevated/20">
                                    <td className="px-3 py-2 text-text-primary font-medium">{part.descripcion}</td>
                                    <td className="px-3 py-2 text-center font-mono text-[11px] text-text-secondary">
                                      {part.fecha_llegada ? (
                                        <span className="text-amber-glow font-bold">{part.fecha_llegada}</span>
                                      ) : part.precio ? (
                                        <span>S/ {part.precio}</span>
                                      ) : (
                                        <span className="text-text-muted">-</span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2 text-center text-text-secondary font-mono font-bold">
                                      {part.cantidad_solicitada}
                                    </td>
                                    <td className="px-3 py-2 text-center font-mono font-bold text-emerald-400">
                                      {part.cantidad_entregada || 0}
                                    </td>
                                    <td className="px-3 py-2 text-center font-mono font-bold">
                                      {saldo > 0 ? (
                                        <span className="text-yellow-400">{saldo} Pendiente{saldo > 1 ? 's' : ''}</span>
                                      ) : (
                                        <span className="text-emerald-400">✓ Completo</span>
                                      )}
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                      )
                    }

                    return (
                      <>
                      <CollapsibleSection
                        title="Control de Repuestos"
                        icon={<Package size={12} />}
                        defaultOpen={true}
                        badge={PARTS_STATUS_LABELS[ps]}
                      >
                        <div className="space-y-4">
                          {/* ── Tabla 1: Repuestos Solicitados en Diagnóstico ── */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-neon-blue flex items-center gap-1.5">
                                🔍 Repuestos Solicitados en Diagnóstico
                              </span>
                              {diagParts.length > 0 && (
                                <span className="text-[10px] font-mono text-text-muted">
                                  {diagParts.length} {diagParts.length === 1 ? 'ítem' : 'ítems'}
                                </span>
                              )}
                            </div>
                            {renderPartsTable(diagParts, 'No se registraron repuestos solicitados en la etapa de diagnóstico.')}
                          </div>

                          {/* ── Tabla 2: Repuestos Físicos Aprobados en Servicio (Almacén / Logística) ── */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                                📦 Repuestos Físicos para Servicio (Logística)
                              </span>
                              {servicePhysicalParts.length > 0 && (
                                <span className="text-[10px] font-mono text-text-muted">
                                  {servicePhysicalParts.length} {servicePhysicalParts.length === 1 ? 'ítem' : 'ítems'}
                                </span>
                              )}
                            </div>
                            {renderPartsTable(servicePhysicalParts, 'No se registraron repuestos físicos requeridos para esta etapa.')}
                          </div>

                          {/* ── Tabla 3: Servicios de Taller Aprobados (Operaciones) ── */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                                ⚙️ Servicios y Trabajos Técnicos (Operaciones)
                              </span>
                              {serviceLaborItems.length > 0 && (
                                <span className="text-[10px] font-mono text-text-muted">
                                  {serviceLaborItems.filter(s => s.completed).length} / {serviceLaborItems.length} completados
                                </span>
                              )}
                            </div>

                            {serviceLaborItems.length === 0 ? (
                              <div className="py-2.5 px-3 text-center text-[11px] text-text-muted italic bg-bg-elevated/10 rounded-lg border border-border-subtle/40">
                                No se definieron servicios ni trabajos técnicos específicos.
                              </div>
                            ) : (
                              <div className="rounded-lg border border-purple-500/20 bg-purple-500/[0.02] overflow-hidden">
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="bg-bg-elevated/40 text-[10px] font-bold text-text-muted uppercase tracking-wider">
                                      <th className="px-3 py-2 text-left">Trabajo / Servicio</th>
                                      <th className="px-3 py-2 text-center">Estado</th>
                                      <th className="px-3 py-2 text-center">Fecha Conclusión</th>
                                      {canOperateServices && !isEditing && (
                                        <th className="px-3 py-2 text-right">Acción (Operaciones)</th>
                                      )}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-border-subtle/50">
                                    {serviceLaborItems.map((srv, idx) => {
                                      const srvId = srv.id || srv.descripcion
                                      const isToggling = togglingServiceId === srvId
                                      return (
                                        <tr key={srvId || idx} className="hover:bg-bg-elevated/20 transition-colors">
                                          <td className="px-3 py-2 font-medium text-text-primary">
                                            <div className="flex items-center gap-2">
                                              <span className={`w-1.5 h-1.5 rounded-full ${srv.completed ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]' : 'bg-purple-400/60'}`} />
                                              <span className={srv.completed ? 'line-through text-text-muted' : 'text-text-primary'}>
                                                {srv.descripcion}
                                              </span>
                                            </div>
                                          </td>
                                          <td className="px-3 py-2 text-center">
                                            {srv.completed ? (
                                              <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                                <CheckCircle2 size={10} />
                                                Completado
                                              </span>
                                            ) : (
                                              <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/30">
                                                <Circle size={10} />
                                                Pendiente
                                              </span>
                                            )}
                                          </td>
                                          <td className="px-3 py-2 text-center font-mono text-[11px] text-text-secondary">
                                            {srv.completed_at ? formatDate(srv.completed_at) : (
                                              <span className="text-text-muted italic text-[10px]">Pendiente de taller</span>
                                            )}
                                          </td>
                                          {canOperateServices && !isEditing && (
                                            <td className="px-3 py-2 text-right">
                                              <button
                                                type="button"
                                                onClick={() => handleToggleService(srvId, !!srv.completed)}
                                                disabled={isToggling}
                                                className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase transition-all inline-flex items-center gap-1.5 ${
                                                  srv.completed
                                                    ? 'bg-bg-elevated text-text-muted hover:text-yellow-400 border border-border-subtle hover:border-yellow-400/40'
                                                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 shadow-sm'
                                                }`}
                                              >
                                                {isToggling ? (
                                                  <Loader2 size={11} className="animate-spin" />
                                                ) : srv.completed ? (
                                                  'Desmarcar'
                                                ) : (
                                                  <>
                                                    <CheckCircle2 size={11} />
                                                    Marcar Listo
                                                  </>
                                                )}
                                              </button>
                                            </td>
                                          )}
                                        </tr>
                                      )
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        </div>
                      </CollapsibleSection>

                      {/* Historial de entregas y devoluciones (desplegable independiente, encogido por defecto) */}
                      {(equipment as any).parts_deliveries && (equipment as any).parts_deliveries.length > 0 && (
                        <CollapsibleSection
                          title="Historial de Repuestos"
                          icon={<History size={12} />}
                          defaultOpen={false}
                          badge={(equipment as any).parts_deliveries.length}
                        >
                          <div className="space-y-1.5">
                            {((equipment as any).parts_deliveries as any[]).map((d: any, idx: number) => {
                              const isReturn = d.tipo === 'DEVOLUCION'
                              return (
                                <div
                                  key={d.id || idx}
                                  className={`p-2 rounded-lg border text-[10px] space-y-0.5 ${
                                    isReturn
                                      ? 'bg-red-500/[0.04] border-red-500/30'
                                      : 'bg-bg-elevated/30 border-border-subtle/50'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className={`font-bold flex items-center gap-1.5 ${isReturn ? 'text-red-400' : 'text-text-primary'}`}>
                                      {isReturn ? (
                                        <span className="px-1.5 py-0.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-[9px] font-bold uppercase tracking-wider">↩ Devolución</span>
                                      ) : (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[9px] font-bold uppercase tracking-wider">📦 Entrega</span>
                                      )}
                                      {isReturn
                                        ? d.items?.map((i: any) => `${i.cantidad_devuelta}× ${i.descripcion} (${i.motivo})`).join(', ')
                                        : d.items?.map((i: any) => `${i.cantidad}× ${i.descripcion}`).join(', ')
                                      }
                                    </span>
                                    <span className="text-text-muted shrink-0">{formatDate(d.fecha)}</span>
                                  </div>
                                  <span className="text-text-secondary">
                                    {isReturn ? 'Devuelto por: ' : 'Por: '}
                                    <strong>{d.devuelto_por || d.entregado_por}</strong>
                                  </span>
                                  {d.observaciones && (
                                    <p className={`italic ${isReturn ? 'text-red-400/70' : 'text-text-muted'}`}>{d.observaciones}</p>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </CollapsibleSection>
                      )}
                      </>
                    )
                  })()}

                  {/* ── Observaciones y Comentarios por Transición de Estado ── */}
                  {activeTab === 'comments' && (() => {
                    const entriesWithNotes = history.filter((h: any) => h.notes || h.override_reason)
                    return (
                      <div className="space-y-3 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                            <MessageSquare size={13} className="text-amber-glow" />
                            Notas dejadas por las áreas en cada transición
                          </span>
                          <span className="text-[10px] font-mono text-text-muted">
                            {entriesWithNotes.length} {entriesWithNotes.length === 1 ? 'nota' : 'notas'}
                          </span>
                        </div>

                        {entriesWithNotes.length === 0 ? (
                          <div className="py-8 px-4 text-center rounded-lg border border-border-subtle/50 bg-bg-elevated/20">
                            <MessageSquare size={20} className="mx-auto mb-2 text-text-muted/60" />
                            <p className="text-xs text-text-secondary">
                              No hay observaciones ni comentarios registrados en las transiciones de estado.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2.5 max-h-[420px] overflow-y-auto scrollbar-thin pr-1">
                            {entriesWithNotes.map((h: any, idx: number) => (
                              <div
                                key={h.id || idx}
                                className="p-3 text-xs bg-bg-elevated/30 rounded-lg border border-border-subtle/50 space-y-2"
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
                                  {h.changed_by_role && (
                                    <span className="px-1.5 py-0.5 rounded bg-bg-surface border border-border-subtle text-[9px] font-bold text-neon-blue uppercase">
                                      {h.changed_by_role}
                                    </span>
                                  )}
                                  {h.changed_by_username && (
                                    <span>
                                      Por: <strong className="text-text-primary">{h.changed_by_username}</strong>
                                    </span>
                                  )}
                                </div>

                                <div
                                  className={`p-2.5 rounded text-xs leading-relaxed ${
                                    h.is_override
                                      ? 'bg-neon-purple/5 border border-neon-purple/20 text-neon-purple italic'
                                      : 'bg-bg-surface/60 border border-border-subtle/80 text-text-primary'
                                  }`}
                                >
                                  {h.notes || h.override_reason}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })()}

                  {/* ── Historial de Estados (Pestaña Historial y Tiempos) ── */}
                  {activeTab === 'history' && (
                    <StatusHistorySection history={history} formatDate={formatDate} />
                  )}
                </div>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Modal de cambio de estado */}
      {equipment && (
        <StatusChangeModal
          isOpen={isStatusModalOpen}
          onClose={() => setIsStatusModalOpen(false)}
          equipmentId={equipment.id}
          currentStatusId={equipment.current_status_id}
          currentStatusName={equipment.status_name}
          currentStatusColor={equipment.status_color}
          nextStates={nextStates}
          onSuccess={handleStatusChangeSuccess}
          onConflict={handleStatusChangeSuccess}
        />
      )}

      {/* Modal de devolución de repuestos (Operaciones ➔ Logística) */}
      {equipment && (equipment as any).approved_parts && (
        <ModalDevolucionRepuestos
          isOpen={isReturnModalOpen}
          onClose={() => setIsReturnModalOpen(false)}
          equipmentId={equipment.id}
          frNumber={equipment.fr_number || ''}
          approvedParts={(equipment as any).approved_parts as ApprovedPartItem[]}
          onSuccess={() => {
            mutate()
            if (onStatusUpdated) onStatusUpdated()
          }}
        />
      )}

      {/* Modal de entrega de repuestos (Logística) */}
      {equipment && (equipment as any).approved_parts && (equipment as any).approved_parts.length > 0 && (
        <ModalEntregaRepuestos
          isOpen={isPartsModalOpen}
          onClose={() => setIsPartsModalOpen(false)}
          equipmentId={equipment.id}
          frNumber={equipment.fr_number || ''}
          approvedParts={(equipment as any).approved_parts as ApprovedPartItem[]}
          onSuccess={() => {
            mutate()
            if (onStatusUpdated) onStatusUpdated()
          }}
        />
      )}

      {/* Modal de etiqueta QR */}
      {equipment && (
        <QRPrintModal
          isOpen={isQrModalOpen}
          onClose={() => setIsQrModalOpen(false)}
          serialNumber={equipment.serial_number || ''}
          frNumber={equipment.fr_number || ''}
          brand={equipment.brand || ''}
          model={equipment.model || ''}
          clientName={equipment.client_name || ''}
        />
      )}
    </>
  )
}
