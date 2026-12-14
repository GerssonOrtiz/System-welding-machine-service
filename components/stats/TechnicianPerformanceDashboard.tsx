'use client'

import React, { useEffect, useState, useCallback } from 'react'
import {
  Wrench,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ChevronRight,
  MessageSquare,
  Tag,
  Layers,
  X,
  FileText,
} from 'lucide-react'

interface TechnicianSummary {
  technician_id: number
  technician_name: string
  is_active: boolean
  total_interventions: number
  diagnosis_count: number
  service_count: number
  completed_count: number
  in_progress_count: number
  reassigned_count: number
  avg_effective_minutes: number | null
  avg_business_days: number | null
  on_time_rate: number | null
  rework_rate: number | null
  last_intervention_at: string | null
}

interface BrandStat {
  brand: string
  total_count: number
  diagnosis_count: number
  service_count: number
  avg_effective_minutes: number | null
  avg_business_days: number | null
}

interface ModelObservation {
  stage: 'DIAGNOSTICO' | 'SERVICIO'
  comment: string
  failure_category: string | null
  supervisor_notes: string | null
  effective_minutes: number | null
  business_days_elapsed: number | null
  is_on_time: boolean | null
  rework_required: boolean
  started_at: string
}

interface ModelStat {
  brand: string
  model: string
  total_count: number
  diagnosis_count: number
  service_count: number
  completed_count: number
  in_progress_count: number
  avg_effective_minutes: number | null
  min_effective_minutes: number | null
  max_effective_minutes: number | null
  avg_business_days: number | null
  on_time_rate: number | null
  rework_count: number
  failure_categories: Array<{ category: string; count: number }>
  observations: ModelObservation[]
}

interface Props {
  canEvaluate?: boolean
}

function formatMinutes(mins: number | null): string {
  if (mins == null) return '—'
  if (mins < 60) return `${Math.round(mins)} min`
  const h = Math.floor(mins / 60)
  const m = Math.round(mins % 60)
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

export function TechnicianPerformanceDashboard(_props: Props) {
  const [stage, setStage] = useState<string>('')
  const [summaries, setSummaries] = useState<TechnicianSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedTechId, setSelectedTechId] = useState<number | null>(null)
  const [brandStats, setBrandStats] = useState<BrandStat[]>([])
  const [modelStats, setModelStats] = useState<ModelStat[]>([])
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [selectedModel, setSelectedModel] = useState<ModelStat | null>(null)

  const fetchSummaries = useCallback(async () => {
    setLoading(true)
    try {
      const qs = stage ? `?stage=${encodeURIComponent(stage)}` : ''
      const res = await fetch(`/api/stats/technicians${qs}`)
      const json = await res.json()
      if (json.success) {
        setSummaries(json.data || [])
        if (!selectedTechId && json.data?.length > 0) {
          setSelectedTechId(json.data[0].technician_id)
        }
      }
    } finally {
      setLoading(false)
    }
  }, [stage, selectedTechId])

  const fetchTechDetails = useCallback(async (techId: number) => {
    setLoadingDetails(true)
    setBrandStats([])
    setModelStats([])
    try {
      const qs = stage ? `?stage=${encodeURIComponent(stage)}` : ''
      const res = await fetch(`/api/stats/technicians/${techId}${qs}`)
      const json = await res.json()
      if (json.success) {
        setBrandStats(json.data?.brand_stats || [])
        setModelStats(json.data?.model_stats || [])
      }
    } finally {
      setLoadingDetails(false)
    }
  }, [stage])

  useEffect(() => {
    fetchSummaries()
  }, [fetchSummaries])

  useEffect(() => {
    if (selectedTechId) {
      fetchTechDetails(selectedTechId)
    }
  }, [selectedTechId, fetchTechDetails])

  const totalInterv = summaries.reduce((acc, s) => acc + Number(s.total_interventions || 0), 0)
  const totalDiag = summaries.reduce((acc, s) => acc + Number(s.diagnosis_count || 0), 0)
  const totalServ = summaries.reduce((acc, s) => acc + Number(s.service_count || 0), 0)
  const techsWithTime = summaries.filter((s) => s.avg_effective_minutes != null)
  const globalAvgMinutes =
    techsWithTime.length > 0
      ? Math.round(
          techsWithTime.reduce((acc, s) => acc + Number(s.avg_effective_minutes), 0) / techsWithTime.length
        )
      : null

  const selectedTechName =
    summaries.find((s) => s.technician_id === selectedTechId)?.technician_name ?? 'Técnico'

  return (
    <div className="space-y-6">
      {/* Header + Filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Estadísticas por Técnico</h1>
          <p className="text-sm text-slate-400">
            Marcas y modelos intervenidos en diagnóstico y servicio, tiempos de demora y observaciones.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value)}
            className="bg-slate-900/80 border border-slate-700/70 text-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
          >
            <option value="">Todas las etapas</option>
            <option value="DIAGNOSTICO">Solo Diagnóstico</option>
            <option value="SERVICIO">Solo Servicio</option>
          </select>
          <button
            onClick={() => {
              fetchSummaries()
              if (selectedTechId) fetchTechDetails(selectedTechId)
            }}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-200 text-sm transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      {/* KPIs Globales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs uppercase tracking-wider">
            <span>Total Intervenciones</span>
            <Wrench className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{totalInterv}</p>
        </div>
        <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs uppercase tracking-wider">
            <span>Diagnósticos / Servicios</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {totalDiag} <span className="text-slate-500 text-base font-normal">/</span> {totalServ}
          </p>
        </div>
        <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs uppercase tracking-wider">
            <span>Técnicos Activos</span>
            <Layers className="w-4 h-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {summaries.filter((s) => s.is_active).length}
          </p>
        </div>
        <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs uppercase tracking-wider">
            <span>Tiempo Promedio Global</span>
            <Clock className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{formatMinutes(globalAvgMinutes)}</p>
        </div>
      </div>

      {/* Tabla Comparativa de Técnicos */}
      <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200">Comparativa por Técnico</h2>
          <span className="text-xs text-slate-400">Selecciona un técnico para ver sus marcas, modelos y observaciones</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-950/50 text-slate-400 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Técnico</th>
                <th className="px-4 py-3 text-right">Diagnósticos</th>
                <th className="px-4 py-3 text-right">Servicios</th>
                <th className="px-4 py-3 text-right">Tiempo Prom.</th>
                <th className="px-4 py-3 text-right">Días Hábiles</th>
                <th className="px-4 py-3 text-right">Puntualidad</th>
                <th className="px-4 py-3 text-right">Retrabajo</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {summaries.map((tech) => {
                const isSelected = selectedTechId === tech.technician_id
                return (
                  <tr
                    key={tech.technician_id}
                    onClick={() => setSelectedTechId(tech.technician_id)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-cyan-500/10' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-4 py-3 font-medium text-white flex items-center gap-2">
                      <span>{tech.technician_name}</span>
                      {!tech.is_active && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                          Inactivo
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-300">{tech.diagnosis_count}</td>
                    <td className="px-4 py-3 text-right text-slate-300">{tech.service_count}</td>
                    <td className="px-4 py-3 text-right text-cyan-300">
                      {formatMinutes(tech.avg_effective_minutes)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-300">
                      {tech.avg_business_days != null ? `${tech.avg_business_days} d` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-300">
                      {tech.on_time_rate != null ? `${tech.on_time_rate}%` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {tech.rework_rate != null ? (
                        <span className={Number(tech.rework_rate) > 10 ? 'text-rose-400' : 'text-emerald-400'}>
                          {tech.rework_rate}%
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500">
                      <ChevronRight className="w-4 h-4 inline" />
                    </td>
                  </tr>
                )
              })}
              {summaries.length === 0 && !loading && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No hay intervenciones registradas aún.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detalle del Técnico Seleccionado: Marcas, Gráficas y Modelos */}
      {selectedTechId && (
        <div className="space-y-6">
          {loadingDetails ? (
            <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 p-8 space-y-6 animate-pulse">
              <div className="flex items-center justify-center gap-3 text-cyan-400">
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span className="text-sm font-medium">
                  Cargando estadísticas de {selectedTechName}...
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="h-20 rounded-lg bg-slate-800/60" />
                <div className="h-20 rounded-lg bg-slate-800/60" />
                <div className="h-20 rounded-lg bg-slate-800/60" />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="h-44 rounded-lg bg-slate-800/60" />
                <div className="h-44 rounded-lg bg-slate-800/60" />
              </div>
            </div>
          ) : (
            <>
              {/* 1. Marcas Intervenidas */}
              <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-cyan-400" />
                    <h2 className="text-sm font-semibold text-slate-200">
                      Marcas Intervenidas — <span className="text-cyan-400">{selectedTechName}</span>
                    </h2>
                  </div>
                </div>
                <div className="p-4">
                  {brandStats.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {brandStats.map((b) => (
                        <div
                          key={b.brand}
                          className="rounded-lg bg-slate-950/60 border border-slate-800/80 p-3.5 flex flex-col justify-between gap-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-white text-sm">{b.brand}</span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 font-medium">
                              {b.total_count} {b.total_count === 1 ? 'intervención' : 'intervenciones'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-slate-800/60">
                            <span>Diag: <strong className="text-slate-200">{b.diagnosis_count}</strong></span>
                            <span>Serv: <strong className="text-slate-200">{b.service_count}</strong></span>
                            <span>Prom: <strong className="text-cyan-300">{formatMinutes(b.avg_effective_minutes)}</strong></span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-slate-500 text-sm py-4">
                      Sin marcas registradas en el filtro actual.
                    </p>
                  )}
                </div>
              </div>

              {/* 2. Gráficas Visuales */}
              {(brandStats.length > 0 || modelStats.length > 0) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Gráfica: Diagnóstico vs Servicio por Marca */}
                  <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-200">
                        Diagnóstico vs. Servicio por Marca
                      </h3>
                      <div className="flex items-center gap-3 text-[11px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500 inline-block" /> Diag
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Serv
                        </span>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {(() => {
                        const maxBrand = Math.max(...brandStats.map((b) => b.total_count), 1)
                        return brandStats.slice(0, 6).map((b) => {
                          const diagPct = (b.diagnosis_count / maxBrand) * 100
                          const servPct = (b.service_count / maxBrand) * 100
                          return (
                            <div key={b.brand} className="space-y-1">
                              <div className="flex justify-between text-xs">
                                <span className="text-slate-200 font-medium">{b.brand}</span>
                                <span className="text-slate-400">
                                  {b.diagnosis_count} / {b.service_count} ({b.total_count})
                                </span>
                              </div>
                              <div className="h-2.5 w-full rounded-full bg-slate-950 overflow-hidden flex">
                                <div
                                  style={{ width: `${diagPct}%` }}
                                  className="h-full bg-cyan-500 transition-all duration-500"
                                />
                                <div
                                  style={{ width: `${servPct}%` }}
                                  className="h-full bg-emerald-500 transition-all duration-500"
                                />
                              </div>
                            </div>
                          )
                        })
                      })()}
                    </div>
                  </div>

                  {/* Gráfica: Top Modelos y Demora Promedio */}
                  <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-200">
                        Top Modelos Intervenidos y Demora
                      </h3>
                      <span className="text-[11px] text-slate-400">Equipos / Tiempo prom.</span>
                    </div>
                    <div className="space-y-3">
                      {(() => {
                        const maxModel = Math.max(...modelStats.map((m) => m.total_count), 1)
                        return modelStats.slice(0, 6).map((m) => {
                          const pct = (m.total_count / maxModel) * 100
                          return (
                            <div key={`${m.brand}-${m.model}`} className="space-y-1">
                              <div className="flex justify-between text-xs gap-2">
                                <span className="text-slate-200 font-medium truncate">
                                  {m.brand} {m.model}
                                </span>
                                <span className="text-slate-400 shrink-0">
                                  <strong className="text-white">{m.total_count}</strong> eq •{' '}
                                  <span className="text-cyan-300">{formatMinutes(m.avg_effective_minutes)}</span>
                                </span>
                              </div>
                              <div className="h-2.5 w-full rounded-full bg-slate-950 overflow-hidden">
                                <div
                                  style={{ width: `${pct}%` }}
                                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all duration-500"
                                />
                              </div>
                            </div>
                          )
                        })
                      })()}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Estadísticas por Modelo */}
          <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-slate-200">
                  Equipos y Tiempos por Modelo — <span className="text-cyan-400">{selectedTechName}</span>
                </h2>
              </div>
              <span className="text-xs text-slate-400">Haz clic en &quot;Ver resumen&quot; para ver observaciones y motivos de demora</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-950/50 text-slate-400 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Marca / Modelo</th>
                    <th className="px-4 py-3 text-right">Equipos</th>
                    <th className="px-4 py-3 text-right">Diag / Serv</th>
                    <th className="px-4 py-3 text-right">Demora Prom.</th>
                    <th className="px-4 py-3 text-right">Días Hábiles</th>
                    <th className="px-4 py-3 text-right">Puntualidad</th>
                    <th className="px-4 py-3 text-right">Retrabajos</th>
                    <th className="px-4 py-3 text-right">Detalles</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {modelStats.map((m) => (
                    <tr key={`${m.brand}-${m.model}`} className="hover:bg-slate-800/30 transition">
                      <td className="px-4 py-3">
                        <span className="text-xs text-slate-400 block">{m.brand}</span>
                        <span className="font-medium text-white">{m.model}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-white">{m.total_count}</td>
                      <td className="px-4 py-3 text-right text-slate-300">
                        {m.diagnosis_count} / {m.service_count}
                      </td>
                      <td className="px-4 py-3 text-right text-cyan-300">
                        {formatMinutes(m.avg_effective_minutes)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300">
                        {m.avg_business_days != null ? `${m.avg_business_days} d` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300">
                        {m.on_time_rate != null ? `${m.on_time_rate}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {m.rework_count > 0 ? (
                          <span className="text-rose-400 font-medium">{m.rework_count}</span>
                        ) : (
                          <span className="text-slate-500">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setSelectedModel(m)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-300 text-xs font-medium transition"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Ver resumen
                        </button>
                      </td>
                    </tr>
                  ))}
                  {modelStats.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                        Este técnico no tiene modelos registrados en el filtro actual.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
            </>
          )}
        </div>
      )}

      {/* Modal Resumen del Modelo Intervenido */}
      {selectedModel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-700 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-xs text-cyan-400 font-medium uppercase tracking-wider">
                  {selectedModel.brand} • {selectedTechName}
                </p>
                <h3 className="text-lg font-semibold text-white">{selectedModel.model}</h3>
              </div>
              <button
                onClick={() => setSelectedModel(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {/* Métricas resumen */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-3">
                  <p className="text-[11px] text-slate-400 uppercase">Intervenciones</p>
                  <p className="text-lg font-bold text-white mt-0.5">{selectedModel.total_count}</p>
                  <p className="text-[11px] text-slate-500">
                    {selectedModel.diagnosis_count} diag / {selectedModel.service_count} serv
                  </p>
                </div>
                <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-3">
                  <p className="text-[11px] text-slate-400 uppercase">Demora Promedio</p>
                  <p className="text-lg font-bold text-cyan-300 mt-0.5">
                    {formatMinutes(selectedModel.avg_effective_minutes)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {selectedModel.avg_business_days != null ? `${selectedModel.avg_business_days} días háb.` : '—'}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-3">
                  <p className="text-[11px] text-slate-400 uppercase">Rango de Tiempo</p>
                  <p className="text-sm font-semibold text-slate-200 mt-1">
                    {formatMinutes(selectedModel.min_effective_minutes)} – {formatMinutes(selectedModel.max_effective_minutes)}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-3">
                  <p className="text-[11px] text-slate-400 uppercase">Puntualidad / Retrabajo</p>
                  <p className="text-sm font-semibold text-slate-200 mt-1">
                    {selectedModel.on_time_rate != null ? `${selectedModel.on_time_rate}%` : '—'} /{' '}
                    <span className={selectedModel.rework_count > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                      {selectedModel.rework_count}
                    </span>
                  </p>
                </div>
              </div>

              {/* Categorías de falla / Motivos de demora */}
              <div>
                <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                  Categorías de Falla / Motivos de Demora
                </h4>
                {selectedModel.failure_categories.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {selectedModel.failure_categories.map((fc) => (
                      <span
                        key={fc.category}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs"
                      >
                        <span>{fc.category}</span>
                        <span className="font-bold text-amber-200">({fc.count})</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Sin categorías de falla registradas.</p>
                )}
              </div>

              {/* Observaciones en Diagnósticos y Servicios */}
              <div>
                <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                  Observaciones en Diagnósticos y Servicios ({selectedModel.observations.length})
                </h4>
                {selectedModel.observations.length > 0 ? (
                  <div className="space-y-2.5">
                    {selectedModel.observations.map((obs, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg bg-slate-950/70 border border-slate-800 p-3 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 font-medium">
                              {obs.stage}
                            </span>
                            {obs.failure_category && (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">
                                {obs.failure_category}
                              </span>
                            )}
                            {obs.rework_required && (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300">
                                <AlertTriangle className="w-3 h-3" /> Retrabajo
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-slate-400">
                            {formatMinutes(obs.effective_minutes)}
                            {obs.business_days_elapsed != null ? ` (${obs.business_days_elapsed} d)` : ''}
                          </span>
                        </div>
                        {obs.comment && (
                          <p className="text-xs text-slate-200 flex items-start gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5 mt-0.5 text-cyan-400 shrink-0" />
                            <span>{obs.comment}</span>
                          </p>
                        )}
                        {obs.supervisor_notes && (
                          <p className="text-xs text-slate-400 italic pl-5">
                            Nota: {obs.supervisor_notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Sin observaciones registradas para este modelo.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
