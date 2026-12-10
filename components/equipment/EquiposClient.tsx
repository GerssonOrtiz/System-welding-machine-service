// components/equipment/EquiposClient.tsx
'use client'

import React, { useState, useEffect } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Database, Activity, AlertTriangle, CheckCircle, Clock, Download, Trash2 } from 'lucide-react'
import { useDashboardStats, useEquipmentList, useEquipmentSearch } from '@/hooks/useEquipmentList'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useUser } from '@/hooks/useUser'
import { useRealtimeEquipmentInvalidation } from '@/hooks/useRealtimePizarra'
import EquipmentTable from '@/components/equipment/EquipmentTable'
import EquipmentForm from '@/components/equipment/EquipmentForm'

interface EquiposClientProps {
  initialEquipmentData?: any
  initialIncludeDelivered?: boolean
}

export default function EquiposClient({
  initialEquipmentData,
  initialIncludeDelivered = false,
}: EquiposClientProps) {
  usePageTitle('Equipos')
  const { role } = useUser()
  const [currentPage, setCurrentPage] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [serviceFilter, setServiceFilter] = useState('')
  const isViewingDelivered = statusFilter.trim().toLowerCase() === 'entregado'
  const includeDelivered = role === 'visualizador' || isViewingDelivered
  const canViewStatsRole = ['superadmin', 'admin', 'visualizador'].includes(role || '')
  const { stats, isLoading: loadingStats, mutate: mutateStats } = useDashboardStats(canViewStatsRole)

  const useInitialFallback =
    currentPage === 0 &&
    !statusFilter &&
    !serviceFilter &&
    includeDelivered === initialIncludeDelivered

  const { equipments, total, totalPages, isLoading, mutate } = useEquipmentList(
    currentPage,
    includeDelivered,
    statusFilter || undefined,
    serviceFilter || undefined,
    useInitialFallback ? initialEquipmentData : undefined
  )

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isPurgeOpen, setIsPurgeOpen] = useState(false)
  const [isPurging, setIsPurging] = useState(false)

  // Debounce 300ms para búsqueda estandarizada con useEquipmentSearch
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const {
    results: searchResults,
    total: searchTotal,
    isLoading: isSearching,
    mutate: mutateSearch,
  } = useEquipmentSearch(debouncedSearch, includeDelivered)

  // Suscripción ligera para invalidar SWR ante cambios en tiempo real
  useRealtimeEquipmentInvalidation(() => {
    mutate()
    if (canViewStatsRole) mutateStats()
    if (debouncedSearch.trim().length >= 2) mutateSearch()
  })

  const canRegister = role === 'recepcion' || role === 'superadmin'
  const isSuperadmin = role === 'superadmin'

  const handleExportCsv = () => {
    window.location.href = '/api/equipment/export?format=csv'
  }

  const handlePurgeDatabase = async () => {
    setIsPurging(true)
    try {
      const res = await fetch('/api/equipment?confirm_purge=PURGE_ALL_EQUIPMENT', {
        method: 'DELETE',
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        alert(json.error || 'Error al eliminar la base de datos')
        return
      }
      setIsPurgeOpen(false)
      mutate()
      if (canViewStatsRole) mutateStats()
    } catch {
      alert('Error de red al intentar eliminar la base de datos')
    } finally {
      setIsPurging(false)
    }
  }

  const getPageTitle = () => {
    if (role === 'recepcion') return 'Módulo de Recepción - Equipos Relevantes'
    if (role === 'almacen') return 'Módulo de Almacén - Equipos en Espera de Repuestos'
    if (role === 'visualizador') return 'Consulta General de Equipos'
    return 'Lista de Equipos Activos'
  }

  const getPageDescription = () => {
    if (role === 'recepcion') return 'Registro de nuevos ingresos y entrega de equipos culminadas.'
    if (role === 'almacen') return 'Bandeja de equipos pendientes de entrega de repuestos técnicos.'
    if (role === 'visualizador') return 'Búsqueda e historial completo de todos los equipos del sistema.'
    return 'Seguimiento completo de todos los equipos en proceso activo.'
  }

  const isInSearchMode = debouncedSearch.trim().length >= 2
  const displayEquipments = isInSearchMode ? searchResults : equipments
  const displayTotal = isInSearchMode ? searchTotal : total
  const showLoader = isSearching || (isLoading && !isInSearchMode)

  return (
    <div className="space-y-5 font-sans text-text-primary p-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neon-blue tracking-wider uppercase">{getPageTitle()}</h1>
          <p className="text-text-secondary text-xs mt-1">{getPageDescription()}</p>
        </div>

        {(canRegister || isSuperadmin) && (
          <div className="flex items-center gap-3 flex-wrap">
            {isSuperadmin && (
              <>
                <button
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-bg-elevated border border-border-subtle text-text-primary text-xs font-bold uppercase hover:border-neon-blue hover:text-neon-blue transition-all select-none"
                >
                  <Download size={14} />
                  Exportar CSV
                </button>

                <Dialog.Root open={isPurgeOpen} onOpenChange={setIsPurgeOpen}>
                  <Dialog.Trigger asChild>
                    <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-bold uppercase hover:bg-red-500/20 hover:border-red-500/60 transition-all select-none">
                      <Trash2 size={14} />
                      Eliminar Base de Datos
                    </button>
                  </Dialog.Trigger>
                  <Dialog.Portal>
                    <Dialog.Overlay className="fixed inset-0 bg-bg-base/85 backdrop-blur-sm z-50 transition-opacity" />
                    <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-bg-surface border border-red-500/40 rounded-xl p-6 z-50 text-text-primary shadow-glass">
                      <Dialog.Title className="text-base font-bold text-red-400 uppercase tracking-wider mb-2">
                        Eliminar Base de Datos
                      </Dialog.Title>
                      <p className="text-xs text-text-secondary mb-6 leading-relaxed">
                        Esta acción eliminará permanentemente todos los registros de equipos de la base de datos. No se puede deshacer.
                      </p>
                      <div className="flex justify-end gap-3">
                        <button
                          type="button"
                          disabled={isPurging}
                          onClick={() => setIsPurgeOpen(false)}
                          className="px-4 py-2 rounded-lg border border-border-subtle text-xs font-bold uppercase text-text-secondary hover:text-text-primary transition-all"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={isPurging}
                          onClick={handlePurgeDatabase}
                          className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold uppercase hover:bg-red-500 disabled:opacity-50 transition-all"
                        >
                          {isPurging ? 'Eliminando...' : 'Confirmar Eliminación'}
                        </button>
                      </div>
                    </Dialog.Content>
                  </Dialog.Portal>
                </Dialog.Root>
              </>
            )}

            {canRegister && (
              <Dialog.Root open={isFormOpen} onOpenChange={setIsFormOpen}>
                <Dialog.Trigger asChild>
                  <button className="px-5 py-2.5 rounded-lg bg-electric text-white text-xs font-bold uppercase hover:shadow-neon-blue hover:brightness-110 transition-all select-none">
                    Registrar nuevo equipo
                  </button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="fixed inset-0 bg-bg-base/85 backdrop-blur-sm z-50 transition-opacity" />
                  <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[920px] max-h-[90vh] overflow-y-auto bg-bg-surface border border-neon-blue/30 rounded-xl shadow-neon-blue p-6 md:p-8 z-50 text-text-primary animate-in fade-in zoom-in-95 duration-150 scrollbar-thin">
                    <Dialog.Title className="text-lg font-bold text-neon-blue mb-6 border-b border-border-subtle pb-3 uppercase tracking-wider">
                      Registrar Ingreso de Equipos
                    </Dialog.Title>
                    <EquipmentForm
                      onSuccess={() => {
                        setIsFormOpen(false)
                        mutate()
                        if (canViewStatsRole) mutateStats()
                      }}
                      onCancel={() => setIsFormOpen(false)}
                    />
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            )}
          </div>
        )}
      </div>

      {/* KPIs globales unificados (solo roles con permiso de estadísticas) */}
      {canViewStatsRole && (
        loadingStats ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="glass-card rounded-xl p-4 h-24 animate-pulse" />
            ))}
          </div>
        ) : stats ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <div className="glass-card rounded-xl p-4 hover:glass-card-hover transition-all flex flex-col justify-between group shadow-glass">
              <div className="flex items-center justify-between text-text-forge-mid">
                <span className="text-[10px] font-bold uppercase tracking-wider">Total Base Datos</span>
                <div className="w-7 h-7 rounded-lg bg-amber-ghost border border-amber-border/30 flex items-center justify-center text-amber-glow group-hover:scale-105 transition-all">
                  <Database size={14} />
                </div>
              </div>
              <div className="text-2xl font-black text-text-forge font-mono mt-2 tracking-tight">
                {stats.total_registered}
              </div>
            </div>

            <div className="glass-card rounded-xl p-4 hover:glass-card-hover transition-all flex flex-col justify-between group shadow-glass">
              <div className="flex items-center justify-between text-text-forge-mid">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-glow">Equipos Activos</span>
                <div className="w-7 h-7 rounded-lg bg-amber-ghost border border-amber-border/40 flex items-center justify-center text-amber-glow shadow-amber-sm">
                  <Activity size={14} />
                </div>
              </div>
              <div className="text-2xl font-black text-amber-glow font-mono mt-2 tracking-tight">
                {stats.total_active}
              </div>
            </div>

            <div className="glass-card rounded-xl p-4 hover:border-red-500/50 transition-all flex flex-col justify-between group shadow-glass">
              <div className="flex items-center justify-between text-text-forge-mid">
                <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">Atrasados (+5 Días)</span>
                <div className="w-7 h-7 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 shadow-[0_0_12px_rgba(239,68,68,0.25)]">
                  <AlertTriangle size={14} />
                </div>
              </div>
              <div className="text-2xl font-black text-red-400 font-mono mt-2 tracking-tight">
                {stats.total_delayed}
              </div>
            </div>

            <div className="glass-card rounded-xl p-4 hover:border-emerald-500/50 transition-all flex flex-col justify-between group shadow-glass">
              <div className="flex items-center justify-between text-text-forge-mid">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Entregados este Mes</span>
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.25)]">
                  <CheckCircle size={14} />
                </div>
              </div>
              <div className="text-2xl font-black text-emerald-400 font-mono mt-2 tracking-tight">
                {stats.delivered_this_month}
              </div>
            </div>

            <div className="glass-card rounded-xl p-4 hover:glass-card-hover transition-all flex flex-col justify-between group shadow-glass">
              <div className="flex items-center justify-between text-text-forge-mid">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-glow">Promedio Entrega</span>
                <div className="w-7 h-7 rounded-lg bg-amber-ghost border border-amber-border/40 flex items-center justify-center text-amber-glow shadow-amber-sm">
                  <Clock size={14} />
                </div>
              </div>
              <div className="text-2xl font-black text-amber-core font-mono mt-2 tracking-tight">
                {stats.avg_days_to_delivery}d
              </div>
            </div>
          </div>
        ) : null
      )}

      {/* Barra de búsqueda y filtro */}
      <div className="glass-card rounded-2xl p-4 shadow-glass space-y-3">
        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted text-sm select-none pointer-events-none" />
            <input
              type="text"
              id="equipment-search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setCurrentPage(0)
              }}
              placeholder="Buscar por FR, cliente, marca, modelo, estado..."
              className="w-full bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg pl-9 pr-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:shadow-[0_0_8px_rgba(0,229,255,0.15)] transition-all font-sans"
            />
            {isSearching && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-neon-blue text-[10px] animate-pulse font-mono">
                Buscando...
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setCurrentPage(0)
              }}
              className="flex-1 md:w-48 bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3 py-2.5 text-xs text-text-primary focus:outline-none transition-all"
            >
              <option value="">TODOS LOS ESTADOS</option>
              <option value="En espera de diagnóstico">ESPERA DIAGNÓSTICO</option>
              <option value="En diagnóstico">EN DIAGNÓSTICO</option>
              <option value="Coordinación con el cliente">COORDINACIÓN CON CLIENTE</option>
              <option value="Pendiente de aprobación">PENDIENTE APROBACIÓN</option>
              <option value="Aprobado">APROBADO</option>
              <option value="En espera de repuesto">ESPERA REPUESTO</option>
              <option value="En espera de repuesto adicional">ESPERA REPUESTO ADICIONAL</option>
              <option value="En mantenimiento">EN MANTENIMIENTO</option>
              <option value="Control de calidad">CONTROL DE CALIDAD</option>
              <option value="Servicio culminado">SERVICIO CULMINADO</option>
              <option value="Entregado">ENTREGADO</option>
              <option value="REVISION">REVISIÓN (ADMIN)</option>
              <option value="PRESTAMO">PRÉSTAMO (ADMIN)</option>
            </select>

            <select
              value={serviceFilter}
              onChange={(e) => {
                setServiceFilter(e.target.value)
                setCurrentPage(0)
              }}
              className="flex-1 md:w-48 bg-bg-elevated border border-border-subtle focus:border-neon-blue rounded-lg px-3 py-2.5 text-xs text-text-primary focus:outline-none transition-all"
            >
              <option value="">TODOS LOS SERVICIOS</option>
              <option value="GARANTIA_CABELAB">GARANTÍA CABELAB</option>
              <option value="GARANTIA_ESAB">GARANTÍA ESAB</option>
              <option value="REVISION_GENERAL">REVISIÓN GENERAL</option>
            </select>

            {(searchQuery || statusFilter || serviceFilter) && (
              <button
                onClick={() => {
                  setSearchQuery('')
                  setDebouncedSearch('')
                  setStatusFilter('')
                  setServiceFilter('')
                }}
                className="px-3 py-2.5 text-[10px] font-bold uppercase text-text-secondary border border-border-subtle rounded-lg hover:border-neon-blue hover:text-neon-blue transition-all select-none whitespace-nowrap"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        {/* Indicadores de búsqueda activa */}
        {isInSearchMode && (
          <div className="flex items-center gap-2 mt-2 px-1">
            <span className="text-[10px] text-text-secondary font-mono">
              {displayTotal === 0
                ? 'Sin resultados para '
                : `${displayTotal} resultado${displayTotal !== 1 ? 's' : ''} para `}
              <span className="text-neon-blue font-bold">"{debouncedSearch}"</span>
            </span>
            <span className="text-[10px] text-text-muted"> buscando en FR, cliente, marca, modelo, estado</span>
          </div>
        )}
      </div>

      {/* Main Table Card */}
      <div className="glass-card rounded-2xl p-5 shadow-glass">
        {showLoader ? (
          <div className="flex justify-center items-center py-20">
            <span className="text-neon-blue animate-pulse font-mono text-xs uppercase tracking-widest">
              {isSearching ? 'Buscando equipos...' : 'Cargando lista de equipos...'}
            </span>
          </div>
        ) : (
          <EquipmentTable
            equipments={displayEquipments}
            currentPage={isInSearchMode ? 0 : currentPage}
            totalPages={isInSearchMode ? 1 : totalPages}
            onPageChange={isInSearchMode ? undefined : setCurrentPage}
            onUpdateSuccess={() => {
              mutate()
              if (canViewStatsRole) mutateStats()
              if (isInSearchMode) mutateSearch()
            }}
          />
        )}
      </div>
    </div>
  )
}
