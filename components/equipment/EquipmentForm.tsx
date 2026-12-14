'use client'

import React, { useState, useEffect } from 'react'
import { toast } from 'sonner'
import {
  Plus,
  Trash2,
  Copy,
  ChevronDown,
  ChevronUp,
  Wrench,
  User,
  ClipboardCheck,
  ArrowLeft,
  ArrowRight,
  Check,
  Pencil,
} from 'lucide-react'
import ClientSelector from './ClientSelector'
import BrandSelector from './BrandSelector'
import ModelSelector from './ModelSelector'
import { getNextFrFromList } from '@/lib/utils/fr'

export interface EquipmentItemState {
  id: string // Identificador local de la UI
  fr_number: string
  service_type: 'GARANTIA_CABELAB' | 'GARANTIA_ESAB' | 'REVISION_GENERAL'
  brand: string
  model: string
  serial_number: string
  priority_level: number
  client_report: string
  accessories: string
  condition_in: string
  additional_observations: string
}

interface EquipmentFormProps {
  onSuccess?: () => void
  onCancel?: () => void
}

const SERVICE_TYPE_LABELS: Record<EquipmentItemState['service_type'], string> = {
  REVISION_GENERAL: 'REVISIÓN GENERAL',
  GARANTIA_CABELAB: 'GARANTÍA CABELAB',
  GARANTIA_ESAB: 'GARANTÍA ESAB',
}

function createEmptyEquipmentItem(
  defaultServiceType: 'GARANTIA_CABELAB' | 'GARANTIA_ESAB' | 'REVISION_GENERAL'
): EquipmentItemState {
  return {
    id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    fr_number: '',
    service_type: defaultServiceType,
    brand: '',
    model: '',
    serial_number: '',
    priority_level: 0,
    client_report: '',
    accessories: '',
    condition_in: '',
    additional_observations: '',
  }
}

export default function EquipmentForm({ onSuccess, onCancel }: EquipmentFormProps) {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Paso 1: Datos del cliente
  const [clientName, setClientName] = useState('')
  const [clientDocument, setClientDocument] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [clientPhone, setClientPhone] = useState('')
  const [clientError, setClientError] = useState<string | null>(null)

  // Paso 2: Equipos
  const [equipments, setEquipments] = useState<EquipmentItemState[]>([
    createEmptyEquipmentItem('REVISION_GENERAL'),
  ])

  useEffect(() => {
    let active = true
    fetch('/api/equipment/next-fr')
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.success || !data?.next_fr) return
        setEquipments((prev) =>
          prev.map((item, idx) =>
            idx === 0 && !item.fr_number.trim()
              ? { ...item, fr_number: data.next_fr }
              : item
          )
        )
      })
      .catch(() => {
        // Silencioso: el usuario puede ingresar el FR manualmente
      })
    return () => {
      active = false
    }
  }, [])
  const [collapsedDetails, setCollapsedDetails] = useState<Record<string, boolean>>({})

  const toggleDetails = (id: string) => {
    setCollapsedDetails(prev => ({ ...prev, [id]: !prev[id] }))
  }

  const handleUpdateItem = (id: string, field: keyof EquipmentItemState, value: any) => {
    setEquipments(prev =>
      prev.map(item => {
        if (item.id === id) {
          const updated = { ...item, [field]: value }
          if (field === 'brand' && item.brand !== value) {
            updated.model = ''
          }
          return updated
        }
        return item
      })
    )
  }

  const handleAddEquipment = () => {
    const last = equipments[equipments.length - 1]
    const newItem = createEmptyEquipmentItem('REVISION_GENERAL')
    newItem.fr_number = getNextFrFromList(equipments.map((e) => e.fr_number))
    if (last) {
      newItem.brand = last.brand
      newItem.service_type = last.service_type
    }
    setEquipments(prev => [...prev, newItem])
  }

  const handleDuplicateItem = (itemToClone: EquipmentItemState) => {
    const newItem: EquipmentItemState = {
      ...itemToClone,
      id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      fr_number: getNextFrFromList(equipments.map((e) => e.fr_number)),
      serial_number: '',
    }
    setEquipments(prev => [...prev, newItem])
    toast.info('Se duplicaron los datos del equipo con el siguiente FR.')
  }

  const handleRemoveEquipment = (id: string) => {
    if (equipments.length === 1) {
      toast.warning('Debe haber al menos un equipo en el ingreso.')
      return
    }
    setEquipments(prev => prev.filter(item => item.id !== id))
  }

  const validateStep1 = (): boolean => {
    if (!clientName.trim()) {
      setClientError('El nombre del cliente es obligatorio')
      toast.error('Por favor, ingresa el nombre del cliente')
      return false
    }
    setClientError(null)
    return true
  }

  const validateStep2 = (): boolean => {
    for (let i = 0; i < equipments.length; i++) {
      if (!equipments[i].fr_number.trim()) {
        toast.error(`El Equipo #${i + 1} no tiene Ficha de Recepción (FR)`)
        return false
      }
    }

    const frSet = new Set<string>()
    for (const eq of equipments) {
      const upper = eq.fr_number.trim().toUpperCase()
      if (frSet.has(upper)) {
        toast.error(`El FR "${upper}" está repetido en la lista. Cada equipo debe tener un FR único.`)
        return false
      }
      frSet.add(upper)
    }

    return true
  }

  const handleNextStep = () => {
    if (currentStep === 1 && validateStep1()) {
      setCurrentStep(2)
    } else if (currentStep === 2 && validateStep2()) {
      setCurrentStep(3)
    }
  }

  const handlePrevStep = () => {
    if (currentStep === 2) setCurrentStep(1)
    if (currentStep === 3) setCurrentStep(2)
  }

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()

    if (currentStep !== 3) return
    if (!validateStep1() || !validateStep2()) return

    setIsSubmitting(true)

    try {
      const payload = {
        client_name: clientName.trim(),
        client_document: clientDocument.trim() || null,
        client_email: clientEmail.trim() || null,
        client_phone: clientPhone.trim() || null,
        equipments: equipments.map(eq => ({
          fr_number: eq.fr_number.trim(),
          service_type: eq.service_type,
          brand: eq.brand.trim() || null,
          model: eq.model.trim() || null,
          serial_number: eq.serial_number.trim() || null,
          priority_level: eq.priority_level,
          is_priority: eq.priority_level > 0,
          client_report: eq.client_report.trim() || null,
          accessories: eq.accessories.trim() || null,
          condition_in: eq.condition_in.trim() || null,
          additional_observations: eq.additional_observations.trim() || null,
        })),
      }

      const response = await fetch('/api/equipment/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const resData = await response.json()

      if (!response.ok || !resData.success) {
        throw new Error(resData.error || 'Ocurrió un error al registrar el equipo')
      }

      const totalCreated = resData.data?.total || equipments.length
      toast.success(
        totalCreated > 1
          ? `¡Lote de ${totalCreated} equipos registrado y notificado en un solo correo!`
          : 'Equipo registrado y notificado con éxito'
      )

      if (resData.warning) {
        toast.warning(`Aviso de notificación: ${resData.warning}`)
      }

      if (onSuccess) onSuccess()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || 'Error al registrar los equipos')
    } finally {
      setIsSubmitting(false)
    }
  }

  const isMultiple = equipments.length > 1

  const steps = [
    { id: 1 as const, label: 'Datos del Cliente', icon: User },
    { id: 2 as const, label: `Equipos (${equipments.length})`, icon: Wrench },
    { id: 3 as const, label: 'Resumen Final', icon: ClipboardCheck },
  ]

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'TEXTAREA') {
          e.preventDefault()
        }
      }}
      className="space-y-6 font-sans text-text-forge"
      autoComplete="off"
    >
      {/* ── STEPPER DE PROGRESO ── */}
      <div className="glass-card border border-white/[0.08] rounded-xl p-3 sm:p-4">
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {steps.map((step) => {
            const Icon = step.icon
            const isActive = currentStep === step.id
            const isCompleted = currentStep > step.id

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  if (step.id < currentStep) {
                    setCurrentStep(step.id)
                  } else if (step.id === 2 && currentStep === 1 && validateStep1()) {
                    setCurrentStep(2)
                  } else if (step.id === 3 && currentStep === 2 && validateStep2()) {
                    setCurrentStep(3)
                  }
                }}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-all ${
                  isActive
                    ? 'bg-amber-ghost border-amber-core/60 text-amber-glow shadow-amber-sm'
                    : isCompleted
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15'
                    : 'bg-white/[0.02] border-white/[0.06] text-text-forge-dim'
                }`}
              >
                <span
                  className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold shrink-0 ${
                    isActive
                      ? 'bg-amber-core text-bg-forge'
                      : isCompleted
                      ? 'bg-emerald-500 text-bg-forge'
                      : 'bg-white/[0.06] text-text-forge-mid'
                  }`}
                >
                  {isCompleted ? <Check size={13} /> : step.id}
                </span>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider font-bold block opacity-75">
                    Paso {step.id}
                  </span>
                  <span className="text-xs font-semibold truncate flex items-center gap-1.5">
                    <Icon size={12} className="shrink-0 hidden sm:inline" />
                    <span className="truncate">{step.label}</span>
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* ── PASO 1: DATOS DEL CLIENTE ── */}
      {currentStep === 1 && (
        <div className="glass-card border border-amber-border/30 rounded-xl p-5 sm:p-6 space-y-5 shadow-glass animate-in fade-in duration-150">
          <div className="flex items-center justify-between border-b border-amber-border/20 pb-3">
            <div className="flex items-center gap-2">
              <User className="text-amber-glow" size={18} />
              <span className="text-xs font-bold uppercase tracking-wider text-text-forge">
                Información del Cliente
              </span>
            </div>
            <span className="text-[11px] text-text-forge-mid">
              Campos con * son obligatorios
            </span>
          </div>

          <div className="space-y-4">
            <ClientSelector
              value={clientName}
              onChange={(val) => {
                setClientName(val)
                if (clientError) setClientError(null)
              }}
              error={clientError || undefined}
              label="Nombre del Cliente *"
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-text-secondary uppercase tracking-wider block">
                  RUC o DNI
                </label>
                <input
                  type="text"
                  value={clientDocument}
                  onChange={(e) => setClientDocument(e.target.value.toUpperCase())}
                  placeholder="Ej: 20123456789 / 12345678"
                  maxLength={20}
                  className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3.5 py-2.5 text-sm focus:outline-none transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-text-secondary uppercase tracking-wider block">
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="cliente@empresa.com"
                  className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3.5 py-2.5 text-sm focus:outline-none transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-text-secondary uppercase tracking-wider block">
                  Número de Celular
                </label>
                <input
                  type="tel"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="Ej: 987654321"
                  maxLength={30}
                  className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3.5 py-2.5 text-sm focus:outline-none transition-all"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── PASO 2: REGISTRO DE EQUIPOS ── */}
      {currentStep === 2 && (
        <div className="space-y-5 animate-in fade-in duration-150">
          <div className="flex items-center justify-between px-1">
            <label className="text-xs font-bold text-amber-glow uppercase tracking-wider flex items-center gap-2">
              <Wrench size={14} /> Detalle de Equipos ({equipments.length})
            </label>
            <button
              type="button"
              onClick={handleAddEquipment}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-ghost hover:bg-amber-ghost/70 text-amber-glow border border-amber-border/40 transition-all shadow-amber-sm active:scale-95"
            >
              <Plus size={14} />
              <span>Agregar otro equipo</span>
            </button>
          </div>

          <div className="space-y-4">
            {equipments.map((eq, index) => {
              const isExpanded = !collapsedDetails[eq.id]

              return (
                <div
                  key={eq.id}
                  className="glass-card border border-amber-border/25 hover:border-amber-border/50 rounded-xl p-5 sm:p-6 transition-all shadow-glass space-y-5 relative"
                >
                  {/* Cabecera de la tarjeta del equipo */}
                  <div className="flex items-center justify-between pb-3 border-b border-amber-border/20">
                    <div className="flex items-center gap-2.5">
                      <span className="flex items-center justify-center w-6 h-6 rounded-full bg-amber-ghost text-amber-glow border border-amber-border/40 text-xs font-bold font-mono">
                        {index + 1}
                      </span>
                      <span className="text-xs font-bold uppercase text-text-forge-mid tracking-wider">
                        Equipo {index + 1}
                        {eq.fr_number.trim() && (
                          <span className="text-amber-glow font-mono ml-1.5 text-xs font-bold">
                            [{eq.fr_number.toUpperCase()}]
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDuplicateItem(eq)}
                        title="Duplicar datos de este equipo"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md text-text-forge-mid hover:text-amber-glow hover:bg-amber-ghost border border-transparent hover:border-amber-border/30 transition-all"
                      >
                        <Copy size={12} />
                        <span className="hidden sm:inline">Duplicar</span>
                      </button>

                      {equipments.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveEquipment(eq.id)}
                          title="Eliminar este equipo"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md text-red-400/80 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all"
                        >
                          <Trash2 size={12} />
                          <span className="hidden sm:inline">Quitar</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Campos Principales del Equipo */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-text-forge-mid uppercase tracking-wider block">
                        N° FR *
                      </label>
                      <input
                        type="text"
                        required
                        value={eq.fr_number}
                        onChange={(e) => handleUpdateItem(eq.id, 'fr_number', e.target.value)}
                        placeholder="ej: FR-0042"
                        className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3.5 py-2.5 text-sm focus:outline-none transition-all uppercase font-mono"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-text-secondary uppercase tracking-wider block">
                        Tipo de Servicio
                      </label>
                      <select
                        value={eq.service_type}
                        onChange={(e) => handleUpdateItem(eq.id, 'service_type', e.target.value as any)}
                        className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3.5 py-2.5 text-sm focus:outline-none transition-all"
                      >
                        <option value="REVISION_GENERAL">REVISIÓN GENERAL</option>
                        <option value="GARANTIA_CABELAB">GARANTÍA CABELAB</option>
                        <option value="GARANTIA_ESAB">GARANTÍA ESAB</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-text-secondary uppercase tracking-wider block">
                        Prioridad VIP
                      </label>
                      <select
                        value={eq.priority_level}
                        onChange={(e) => handleUpdateItem(eq.id, 'priority_level', Number(e.target.value))}
                        className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3.5 py-2.5 text-sm focus:outline-none transition-all"
                      >
                        <option value={0}>Normal (Sin prioridad)</option>
                        <option value={1}>⭐ Media</option>
                        <option value={2}>⭐⭐ Alta</option>
                        <option value={3}>⭐⭐⭐ Urgente</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <BrandSelector
                        value={eq.brand}
                        onChange={(val) => handleUpdateItem(eq.id, 'brand', val)}
                        label="Marca"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <ModelSelector
                        value={eq.model}
                        onChange={(val) => handleUpdateItem(eq.id, 'model', val)}
                        brand={eq.brand || undefined}
                        label="Modelo"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-text-forge-mid uppercase tracking-wider block">
                        N° de Serie
                      </label>
                      <input
                        type="text"
                        value={eq.serial_number}
                        onChange={(e) => handleUpdateItem(eq.id, 'serial_number', e.target.value)}
                        placeholder="ej: SN-12345 (opcional)"
                        className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3.5 py-2.5 text-sm focus:outline-none transition-all font-mono"
                      />
                    </div>
                  </div>

                  {/* Sección desplegable: Detalles opcionales */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => toggleDetails(eq.id)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-text-muted hover:text-neon-blue transition-colors select-none py-1"
                    >
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      <span>
                        {isExpanded
                          ? 'Ocultar reporte de falla y accesorios'
                          : '+ Agregar reporte de falla, accesorios u observaciones'}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3 pt-4 border-t border-border-subtle/30 animate-in fade-in duration-150">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                            Reporte del cliente / Falla
                          </label>
                          <textarea
                            value={eq.client_report}
                            onChange={(e) => handleUpdateItem(eq.id, 'client_report', e.target.value)}
                            placeholder="ej: NO ENCIENDE, PRESENTA ALARMA DE TEMPERATURA"
                            rows={2}
                            className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3.5 py-2 text-xs focus:outline-none transition-all resize-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                            Accesorios incluidos
                          </label>
                          <textarea
                            value={eq.accessories}
                            onChange={(e) => handleUpdateItem(eq.id, 'accessories', e.target.value)}
                            placeholder="ej: CABLES, ANTORCHA, ADAPTADOR"
                            rows={2}
                            className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3.5 py-2 text-xs focus:outline-none transition-all resize-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                            Condición física de ingreso
                          </label>
                          <textarea
                            value={eq.condition_in}
                            onChange={(e) => handleUpdateItem(eq.id, 'condition_in', e.target.value)}
                            placeholder="ej: EQUIPO OPERATIVO CON DESGASTE, GOLPE EN TAPA LATERAL"
                            rows={2}
                            className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3.5 py-2 text-xs focus:outline-none transition-all resize-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider block">
                            Observaciones adicionales
                          </label>
                          <textarea
                            value={eq.additional_observations}
                            onChange={(e) => handleUpdateItem(eq.id, 'additional_observations', e.target.value)}
                            placeholder="ej: REQUIERE PRUEBA DE ARRASTRE Y REVISIÓN DE VENTILADOR"
                            rows={2}
                            className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3.5 py-2 text-xs focus:outline-none transition-all resize-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── PASO 3: RESUMEN Y CONFIRMACIÓN ── */}
      {currentStep === 3 && (
        <div className="space-y-5 animate-in fade-in duration-150">
          {/* Resumen del Cliente */}
          <div className="glass-card border border-white/[0.08] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-glow flex items-center gap-2">
                <User size={14} /> Datos del Cliente
              </h3>
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-forge-mid hover:text-amber-glow transition-colors"
              >
                <Pencil size={12} /> Editar cliente
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-text-forge-dim block uppercase text-[10px] font-bold">Cliente</span>
                <span className="text-text-forge font-semibold">{clientName}</span>
              </div>
              <div>
                <span className="text-text-forge-dim block uppercase text-[10px] font-bold">RUC / DNI</span>
                <span className="text-text-forge font-mono">{clientDocument || '—'}</span>
              </div>
              <div>
                <span className="text-text-forge-dim block uppercase text-[10px] font-bold">Correo</span>
                <span className="text-text-forge">{clientEmail || '—'}</span>
              </div>
              <div>
                <span className="text-text-forge-dim block uppercase text-[10px] font-bold">Celular</span>
                <span className="text-text-forge font-mono">{clientPhone || '—'}</span>
              </div>
            </div>
          </div>

          {/* Resumen de Equipos */}
          <div className="glass-card border border-white/[0.08] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-glow flex items-center gap-2">
                <Wrench size={14} /> Equipos a Registrar ({equipments.length})
              </h3>
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-forge-mid hover:text-amber-glow transition-colors"
              >
                <Pencil size={12} /> Editar equipos
              </button>
            </div>

            <div className="space-y-3">
              {equipments.map((eq, idx) => (
                <div
                  key={eq.id}
                  className="bg-white/[0.02] border border-white/[0.06] rounded-lg p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-text-forge-mid">#{idx + 1}</span>
                      <span className="font-mono text-sm font-bold text-amber-glow uppercase">
                        {eq.fr_number}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/[0.06] text-text-forge">
                        {SERVICE_TYPE_LABELS[eq.service_type]}
                      </span>
                      {eq.priority_level > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/40">
                          VIP {eq.priority_level}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-text-forge-mid font-mono">
                      Serie: {eq.serial_number || '—'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-text-forge-dim text-[10px] uppercase font-bold block">Marca / Modelo</span>
                      <span className="text-text-forge">
                        {[eq.brand, eq.model].filter(Boolean).join(' ') || 'Sin especificar'}
                      </span>
                    </div>
                    {eq.client_report && (
                      <div>
                        <span className="text-text-forge-dim text-[10px] uppercase font-bold block">Falla Reportada</span>
                        <span className="text-text-forge-mid">{eq.client_report}</span>
                      </div>
                    )}
                    {eq.accessories && (
                      <div>
                        <span className="text-text-forge-dim text-[10px] uppercase font-bold block">Accesorios</span>
                        <span className="text-text-forge-mid">{eq.accessories}</span>
                      </div>
                    )}
                    {(eq.condition_in || eq.additional_observations) && (
                      <div>
                        <span className="text-text-forge-dim text-[10px] uppercase font-bold block">Condición / Observaciones</span>
                        <span className="text-text-forge-mid">
                          {[eq.condition_in, eq.additional_observations].filter(Boolean).join(' • ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── BOTONES DE NAVEGACIÓN Y ACCIÓN ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-amber-border/20">
        <div>
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={handlePrevStep}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border border-amber-border/30 text-text-forge-mid rounded-lg glass-card hover:bg-amber-ghost/40 transition-all uppercase tracking-wider"
            >
              <ArrowLeft size={14} />
              Anterior
            </button>
          ) : (
            onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-5 py-2.5 text-xs font-bold border border-amber-border/30 text-text-forge-mid rounded-lg glass-card hover:bg-amber-ghost/40 transition-all uppercase tracking-wider"
              >
                Cancelar
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {currentStep < 3 ? (
            <button
              key="next-step-btn"
              type="button"
              onClick={handleNextStep}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 text-xs font-bold rounded-lg bg-amber-core hover:bg-amber-glow text-bg-forge border border-amber-deep shadow-amber-md transition-all uppercase tracking-wider"
            >
              Siguiente
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              key="confirm-submit-btn"
              type="button"
              onClick={() => handleSubmit()}
              disabled={isSubmitting}
              className="px-7 py-2.5 text-xs font-bold rounded-lg bg-amber-core hover:bg-amber-glow text-bg-forge border border-amber-deep shadow-amber-md transition-all uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSubmitting
                ? 'Registrando...'
                : isMultiple
                ? `Confirmar y Registrar Lote (${equipments.length})`
                : 'Confirmar y Registrar Equipo'}
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
