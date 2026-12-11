-- 029_technician_interventions.sql
-- Fase 1: Tabla de intervenciones por técnico (Diagnóstico y Servicio),
-- tiempos efectivos, comentarios técnicos, evaluación de calidad e índices/RLS.

-- ─────────────────────────────────────────
-- 1. TIPOS ENUMERADOS (Idempotentes)
-- ─────────────────────────────────────────

DO $$
BEGIN
  CREATE TYPE public.intervention_stage_enum AS ENUM (
    'DIAGNOSTICO',
    'SERVICIO'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.intervention_outcome_enum AS ENUM (
    'EN_PROGRESO',
    'PAUSADA_REPUESTOS',
    'COMPLETADA',
    'REASIGNADA',
    'RECHAZADA',
    'CANCELADA'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ─────────────────────────────────────────
-- 2. TABLA PRINCIPAL: technician_interventions
-- ─────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.technician_interventions (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Relaciones principales
  equipment_id            UUID NOT NULL REFERENCES public.equipment_records(id) ON DELETE CASCADE,
  technician_id           INTEGER NOT NULL REFERENCES public.technicians(id) ON DELETE RESTRICT,
  stage                   public.intervention_stage_enum NOT NULL,
  is_lead_technician      BOOLEAN NOT NULL DEFAULT true,

  -- Trazabilidad de workflow y auditoría
  started_from_status     TEXT,
  ended_at_status         TEXT,
  status_history_start_id BIGINT REFERENCES public.status_history(id) ON DELETE SET NULL,
  status_history_end_id   BIGINT REFERENCES public.status_history(id) ON DELETE SET NULL,

  -- Control de tiempos (UTC) y productividad
  assigned_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paused_at               TIMESTAMPTZ,
  paused_minutes          INTEGER NOT NULL DEFAULT 0 CHECK (paused_minutes >= 0),
  completed_at            TIMESTAMPTZ,

  -- Duración bruta y efectiva calculadas automáticamente (en minutos)
  duration_minutes        INTEGER GENERATED ALWAYS AS (
    CASE
      WHEN completed_at IS NOT NULL
      THEN GREATEST(0, EXTRACT(EPOCH FROM (completed_at - started_at))::INTEGER / 60)
      ELSE NULL
    END
  ) STORED,
  effective_minutes       INTEGER GENERATED ALWAYS AS (
    CASE
      WHEN completed_at IS NOT NULL
      THEN GREATEST(0, (EXTRACT(EPOCH FROM (completed_at - started_at))::INTEGER / 60) - paused_minutes)
      ELSE NULL
    END
  ) STORED,
  business_days_elapsed   NUMERIC(6,2),

  -- Comentarios y contexto técnico
  technician_comments     TEXT,
  failure_category        VARCHAR(80),
  complexity_level        SMALLINT CHECK (complexity_level BETWEEN 1 AND 3),

  -- Evaluación, efectividad y calidad
  outcome                 public.intervention_outcome_enum NOT NULL DEFAULT 'EN_PROGRESO',
  sla_target_minutes      INTEGER,
  is_on_time              BOOLEAN,
  rework_required         BOOLEAN NOT NULL DEFAULT false,
  rework_reason           TEXT,
  parts_accuracy_ok       BOOLEAN,
  quality_score           SMALLINT CHECK (quality_score BETWEEN 1 AND 5),
  supervisor_notes        TEXT,
  evaluated_by            UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  evaluated_at            TIMESTAMPTZ,

  -- Metadatos
  created_by              UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────
-- 3. RESTRICCIONES E ÍNDICES
-- ─────────────────────────────────────────

-- Evita duplicados activos para el mismo técnico, equipo y etapa
CREATE UNIQUE INDEX IF NOT EXISTS idx_tech_interv_active_unique
  ON public.technician_interventions (equipment_id, technician_id, stage)
  WHERE outcome = 'EN_PROGRESO';

CREATE INDEX IF NOT EXISTS idx_tech_interv_technician_stage_date
  ON public.technician_interventions (technician_id, stage, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_tech_interv_equipment
  ON public.technician_interventions (equipment_id, stage);

CREATE INDEX IF NOT EXISTS idx_tech_interv_outcome_completed
  ON public.technician_interventions (outcome, completed_at DESC)
  WHERE completed_at IS NOT NULL;

-- ─────────────────────────────────────────
-- 4. TRIGGER updated_at
-- ─────────────────────────────────────────

DROP TRIGGER IF EXISTS set_updated_at ON public.technician_interventions;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.technician_interventions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ─────────────────────────────────────────
-- 5. POLÍTICAS RLS (Patrón InitPlan de Migración 028)
-- ─────────────────────────────────────────

ALTER TABLE public.technician_interventions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "technician_interventions_select" ON public.technician_interventions;
CREATE POLICY "technician_interventions_select"
  ON public.technician_interventions FOR SELECT
  USING ((SELECT public.get_current_user_role()) IS NOT NULL);

DROP POLICY IF EXISTS "technician_interventions_insert" ON public.technician_interventions;
CREATE POLICY "technician_interventions_insert"
  ON public.technician_interventions FOR INSERT
  WITH CHECK (
    (SELECT auth.role()) = 'service_role'
    OR (SELECT public.get_current_user_role()) IN ('superadmin', 'admin', 'operaciones')
  );

DROP POLICY IF EXISTS "technician_interventions_update" ON public.technician_interventions;
CREATE POLICY "technician_interventions_update"
  ON public.technician_interventions FOR UPDATE
  USING (
    (SELECT auth.role()) = 'service_role'
    OR (SELECT public.get_current_user_role()) IN ('superadmin', 'admin', 'operaciones')
  )
  WITH CHECK (
    (SELECT auth.role()) = 'service_role'
    OR (SELECT public.get_current_user_role()) IN ('superadmin', 'admin', 'operaciones')
  );

DROP POLICY IF EXISTS "technician_interventions_delete" ON public.technician_interventions;
CREATE POLICY "technician_interventions_delete"
  ON public.technician_interventions FOR DELETE
  USING ((SELECT public.is_superadmin()));
