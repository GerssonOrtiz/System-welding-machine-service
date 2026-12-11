'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import {
  Wrench,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Star,
  RefreshCw,
  ChevronRight,
  MessageSquare,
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
  avg_quality_score: number | null
  last_intervention_at: string | null
}

interface TechnicianLogItem {
  intervention_id: string
  equipment_id: string
  fr_number: string
  brand: string
  model: string
  serial_number: string
  client_name: string
  service_type: string
  stage: 'DIAGNOSTICO' | 'SERVICIO'
  outcome: string
  started_at: string
  completed_at: string | null
  paused_minutes: number
  effective_minutes: number | null
  business_days_elapsed: number | null
  technician_comments: string | null
  failure_category: string | null
  complexity_level: number | null
  is_on_time: boolean | null
  rework_required: boolean
  quality_score: number | null
  supervisor_notes: string | null
}

interface Props {
  canEvaluate: boolean
}

function formatMinutes(mins: number | null): string {
  if (mins == null) return '—'
  if (mins < 60) return `${Math.round(mins)} min`
  const h = Math.floor(mins / 60)
  const m = Math.round(mins % 60)
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

export function TechnicianPerformanceDashboard({ canEvaluate }: Props) {
  const [stage, setStage] = useState<string>('')
  const [summaries, setSummaries] = useState<TechnicianSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedTechId, setSelectedTechId] = useState<number | null>(null)
  const [techLog, setTechLog] = useState<TechnicianLogItem[]>([])
  const [loadingLog, setLoadingLog] = useState(false)

  // Estado para modal rápido de evaluación
  const [evaluatingItem, setEvaluatingItem] = useState<TechnicianLogItem | null>(null)
  const [evalScore, setEvalScore] = useState<number>(5)
  const [evalRework, setEvalRework] = useState<boolean>(false)
  const [evalNotes, setEvalNotes] = useState<string>('')
  const [savingEval, setSavingEval] = useState(false)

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

  const fetchTechLog = useCallback(async (techId: number) => {
    setLoadingLog(true)
    try {
      const qs = stage ? `?stage=${encodeURIComponent(stage)}` : ''
      const res = await fetch(`/api/stats/technicians/${techId}${qs}`)
      const json = await res.json()
      if (json.success) {
        setTechLog(json.data?.log || [])
      }
    } finally {
      setLoadingLog(false)
    }
  }, [stage])

  useEffect(() => {
    fetchSummaries()
  }, [fetchSummaries])

  useEffect(() => {
    if (selectedTechId) {
      fetchTechLog(selectedTechId)
    }
  }, [selectedTechId, fetchTechLog])

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!evaluatingItem) return
    setSavingEval(true)
    try {
      const res = await fetch(`/api/technicians/interventions/${evaluatingItem.intervention_id}/evaluate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quality_score: evalScore,
          rework_required: evalRework,
          supervisor_notes: evalNotes.trim() || null,
        }),
      })
      if (res.ok) {
        setEvaluatingItem(null)
        if (selectedTechId) fetchTechLog(selectedTechId)
        fetchSummaries()
      }
    } finally {
      setSavingEval(false)
    }
  }

  const totalInterv = summaries.reduce((acc, s) => acc + Number(s.total_interventions || 0), 0)
  const totalDiag = summaries.reduce((acc, s) => acc + Number(s.diagnosis_count || 0), 0)
  const totalServ = summaries.reduce((acc, s) => acc + Number(s.service_count || 0), 0)
  const scoredTechs = summaries.filter((s) => s.avg_quality_score != null)
  const globalScore =
    scoredTechs.length > 0
      ? (scoredTechs.reduce((acc, s) => acc + Number(s.avg_quality_score), 0) / scoredTechs.length).toFixed(2)
      : '—'

  return (
    <div className="space-y-6">
      {/* Header + Filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Rendimiento y Evaluación de Técnicos</h1>
          <p className="text-sm text-slate-400">
            Trazabilidad por intervención en diagnóstico y servicio, tiempos efectivos y calidad.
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
              if (selectedTechId) fetchTechLog(selectedTechId)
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
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {summaries.filter((s) => s.is_active).length}
          </p>
        </div>
        <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs uppercase tracking-wider">
            <span>Calificación Promedio</span>
            <Star className="w-4 h-4 text-yellow-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{globalScore} / 5</p>
        </div>
      </div>

      {/* Tabla Comparativa de Técnicos */}
      <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200">Comparativa por Técnico</h2>
          <span className="text-xs text-slate-400">Haz clic en un técnico para ver su bitácora</span>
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
                <th className="px-4 py-3 text-right">Retrabajo</th>
                <th className="px-4 py-3 text-right">Calificación</th>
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
                    <td className="px-4 py-3 text-right">
                      {tech.rework_rate != null ? (
                        <span className={Number(tech.rework_rate) > 10 ? 'text-rose-400' : 'text-emerald-400'}>
                          {tech.rework_rate}%
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-yellow-300">
                      {tech.avg_quality_score != null ? `${tech.avg_quality_score} ★` : '—'}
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

      {/* Bitácora del Técnico Seleccionado */}
      {selectedTechId && (
        <div className="rounded-xl bg-slate-900/60 backdrop-blur-md border border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">
              Bitácora de Equipos Intervenidos —{' '}
              <span className="text-cyan-400">
                {summaries.find((s) => s.technician_id === selectedTechId)?.technician_name}
              </span>
            </h2>
            {loadingLog && <span className="text-xs text-slate-400">Cargando...</span>}
          </div>
          <div className="divide-y divide-slate-800/70">
            {techLog.map((item) => (
              <div key={item.intervention_id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/equipos/${item.equipment_id}`}
                      className="font-mono text-sm font-semibold text-cyan-400 hover:underline"
                    >
                      {item.fr_number}
                    </Link>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {item.stage}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800/80 text-slate-400">
                      {item.outcome}
                    </span>
                    {item.rework_required && (
                      <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300">
                        <AlertTriangle className="w-3 h-3" /> Retrabajo
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-200">
                    {item.brand} {item.model} <span className="text-slate-500">• S/N: {item.serial_number}</span>
                  </p>
                  {item.technician_comments && (
                    <p className="text-xs text-slate-400 flex items-start gap-1.5 mt-1">
                      <MessageSquare className="w-3.5 h-3.5 mt-0.5 text-slate-500 shrink-0" />
                      <span>{item.technician_comments}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Tiempo efectivo</p>
                    <p className="text-sm font-medium text-white">{formatMinutes(item.effective_minutes)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Calificación</p>
                    <p className="text-sm font-medium text-yellow-300">
                      {item.quality_score != null ? `${item.quality_score} / 5` : 'Sin evaluar'}
                    </p>
                  </div>
                  {canEvaluate && (
                    <button
                      onClick={() => {
                        setEvaluatingItem(item)
                        setEvalScore(item.quality_score ?? 5)
                        setEvalRework(item.rework_required)
                        setEvalNotes(item.supervisor_notes ?? '')
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-300 text-xs font-medium transition"
                    >
                      Evaluar
                    </button>
                  )}
                </div>
              </div>
            ))}
            {techLog.length === 0 && !loadingLog && (
              <div className="p-8 text-center text-slate-500 text-sm">
                Este técnico no tiene intervenciones registradas en el filtro actual.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal rápido de evaluación */}
      {evaluatingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveEvaluation}
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-white">
              Evaluar Intervención — {evaluatingItem.fr_number}
            </h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Calificación (1 a 5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={evalScore}
                onChange={(e) => setEvalScore(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={evalRework}
                onChange={(e) => setEvalRework(e.target.checked)}
                className="rounded border-slate-600"
              />
              Requirió retrabajo / garantía
            </label>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Notas del supervisor</label>
              <textarea
                rows={3}
                value={evalNotes}
                onChange={(e) => setEvalNotes(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
                placeholder="Observaciones sobre calidad, tiempos o precisión..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEvaluatingItem(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 text-sm hover:bg-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingEval}
                className="px-4 py-2 rounded-lg bg-cyan-600 text-white text-sm font-medium hover:bg-cyan-500 disabled:opacity-50"
              >
                {savingEval ? 'Guardando...' : 'Guardar Evaluación'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
