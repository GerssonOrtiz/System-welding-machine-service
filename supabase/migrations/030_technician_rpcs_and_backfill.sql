
-- 030_technician_rpcs_and_backfill.sql
-- Fase 2: Cálculo de días hábiles, RPCs analíticas SECURITY INVOKER
-- y backfill histórico idempotente para technician_interventions.

-- ─────────────────────────────────────────
-- 1. FUNCIÓN AUXILIAR: DÍAS HÁBILES
-- ─────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.calculate_business_days(
  p_start TIMESTAMPTZ,
  p_end   TIMESTAMPTZ
)
RETURNS NUMERIC(6,2) AS $$
DECLARE
  v_start_date DATE;
  v_end_date   DATE;
  v_days       INTEGER;
BEGIN
  IF p_start IS NULL OR p_end IS NULL OR p_end <= p_start THEN
    RETURN 0;
  END IF;

  v_start_date := p_start::DATE;
  v_end_date   := p_end::DATE;

  IF v_start_date = v_end_date THEN
    -- Mismo día: fracción proporcional de jornada (mínimo 0.10 si hubo trabajo)
    RETURN ROUND(GREATEST(0.10, EXTRACT(EPOCH FROM (p_end - p_start)) / 86400.0)::NUMERIC, 2);
  END IF;

  SELECT COUNT(*)::INTEGER INTO v_days
  FROM generate_series(v_start_date, v_end_date - 1, INTERVAL '1 day') AS d(day_date)
  WHERE EXTRACT(ISODOW FROM d.day_date) NOT IN (6, 7)
    AND NOT EXISTS (
      SELECT 1
      FROM public.non_business_days nbd
      WHERE nbd.holiday_date = d.day_date::DATE
    );

  RETURN GREATEST(0, v_days)::NUMERIC(6,2);
END;
$$ LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public, pg_temp;

-- ─────────────────────────────────────────
-- 2. RPC: RESUMEN DE RENDIMIENTO POR TÉCNICO
-- ─────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_technician_performance_summary(
  p_start_date    TIMESTAMPTZ DEFAULT NULL,
  p_end_date      TIMESTAMPTZ DEFAULT NULL,
  p_stage         TEXT DEFAULT NULL,
  p_technician_id INTEGER DEFAULT NULL
)
RETURNS TABLE (
  technician_id         INTEGER,
  technician_name       TEXT,
  is_active             BOOLEAN,
  total_interventions   BIGINT,
  diagnosis_count       BIGINT,
  service_count         BIGINT,
  completed_count       BIGINT,
  in_progress_count     BIGINT,
  reassigned_count      BIGINT,
  avg_effective_minutes NUMERIC(10,2),
  avg_business_days     NUMERIC(8,2),
  on_time_rate          NUMERIC(5,2),
  rework_rate           NUMERIC(5,2),
  avg_quality_score     NUMERIC(4,2),
  last_intervention_at  TIMESTAMPTZ
) AS $$
  SELECT
    t.id AS technician_id,
    t.name AS technician_name,
    t.is_active,
    COUNT(ti.id) AS total_interventions,
    COUNT(ti.id) FILTER (WHERE ti.stage = 'DIAGNOSTICO') AS diagnosis_count,
    COUNT(ti.id) FILTER (WHERE ti.stage = 'SERVICIO') AS service_count,
    COUNT(ti.id) FILTER (WHERE ti.outcome = 'COMPLETADA') AS completed_count,
    COUNT(ti.id) FILTER (WHERE ti.outcome IN ('EN_PROGRESO', 'PAUSADA_REPUESTOS')) AS in_progress_count,
    COUNT(ti.id) FILTER (WHERE ti.outcome = 'REASIGNADA') AS reassigned_count,
    ROUND(AVG(ti.effective_minutes) FILTER (WHERE ti.outcome = 'COMPLETADA'), 2) AS avg_effective_minutes,
    ROUND(AVG(ti.business_days_elapsed) FILTER (WHERE ti.outcome = 'COMPLETADA'), 2) AS avg_business_days,
    ROUND(
      100.0 * COUNT(ti.id) FILTER (WHERE ti.is_on_time = true)
      / NULLIF(COUNT(ti.id) FILTER (WHERE ti.is_on_time IS NOT NULL), 0),
      2
    ) AS on_time_rate,
    ROUND(
      100.0 * COUNT(ti.id) FILTER (WHERE ti.rework_required = true)
      / NULLIF(COUNT(ti.id) FILTER (WHERE ti.outcome = 'COMPLETADA'), 0),
      2
    ) AS rework_rate,
    ROUND(AVG(ti.quality_score)::NUMERIC, 2) AS avg_quality_score,
    MAX(ti.started_at) AS last_intervention_at
  FROM public.technicians t
  LEFT JOIN public.technician_interventions ti
    ON ti.technician_id = t.id
    AND (p_start_date IS NULL OR ti.started_at >= p_start_date)
    AND (p_end_date IS NULL OR ti.started_at <= p_end_date)
    AND (p_stage IS NULL OR ti.stage::TEXT = p_stage)
  WHERE (p_technician_id IS NULL OR t.id = p_technician_id)
  GROUP BY t.id, t.name, t.is_active
  ORDER BY total_interventions DESC, t.name ASC;
$$ LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp;

-- ─────────────────────────────────────────
-- 3. RPC: BITÁCORA DE EQUIPOS POR TÉCNICO
-- ─────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_technician_equipment_log(
  p_technician_id INTEGER,
  p_stage         TEXT DEFAULT NULL,
  p_limit         INTEGER DEFAULT 50,
  p_offset        INTEGER DEFAULT 0
)
RETURNS TABLE (
  intervention_id       UUID,
  equipment_id          UUID,
  fr_number             VARCHAR(50),
  brand                 VARCHAR(100),
  model                 VARCHAR(100),
  serial_number         VARCHAR(100),
  client_name           VARCHAR(150),
  service_type          public.service_type_enum,
  stage                 public.intervention_stage_enum,
  outcome               public.intervention_outcome_enum,
  started_at            TIMESTAMPTZ,
  completed_at          TIMESTAMPTZ,
  paused_minutes        INTEGER,
  effective_minutes     INTEGER,
  business_days_elapsed NUMERIC(6,2),
  technician_comments   TEXT,
  failure_category      VARCHAR(80),
  complexity_level      SMALLINT,
  is_on_time            BOOLEAN,
  rework_required       BOOLEAN,
  quality_score         SMALLINT,
  supervisor_notes      TEXT
) AS $$
  SELECT
    ti.id AS intervention_id,
    ti.equipment_id,
    er.fr_number,
    er.brand,
    er.model,
    er.serial_number,
    er.client_name,
    er.service_type,
    ti.stage,
    ti.outcome,
    ti.started_at,
    ti.completed_at,
    ti.paused_minutes,
    ti.effective_minutes,
    ti.business_days_elapsed,
    ti.technician_comments,
    ti.failure_category,
    ti.complexity_level,
    ti.is_on_time,
    ti.rework_required,
    ti.quality_score,
    ti.supervisor_notes
  FROM public.technician_interventions ti
  JOIN public.equipment_records er ON er.id = ti.equipment_id
  WHERE ti.technician_id = p_technician_id
    AND (p_stage IS NULL OR ti.stage::TEXT = p_stage)
  ORDER BY ti.started_at DESC
  LIMIT GREATEST(1, LEAST(p_limit, 200))
  OFFSET GREATEST(0, p_offset);
$$ LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp;

-- ─────────────────────────────────────────
-- 4. BACKFILL HISTÓRICO IDEMPOTENTE 
-- ─────────────────────────────────────────

-- Diagnósticos previos completados
INSERT INTO public.technician_interventions (
  equipment_id,
  technician_id,
  stage,
  assigned_at,
  started_at,
  completed_at,
  business_days_elapsed,
  technician_comments,
  outcome,
  supervisor_notes
)
SELECT
  er.id,
  tech_id,
  'DIAGNOSTICO'::public.intervention_stage_enum,
  er.start_diagnosis_at,
  er.start_diagnosis_at,
  er.end_diagnosis_at,
  public.calculate_business_days(er.start_diagnosis_at, er.end_diagnosis_at),
  er.additional_observations,
  'COMPLETADA'::public.intervention_outcome_enum,
  'Registro migrado automáticamente desde historial previo'
FROM public.equipment_records er
CROSS JOIN LATERAL unnest(er.assigned_technician_ids) AS tech_id
WHERE er.assigned_technician_ids IS NOT NULL
  AND array_length(er.assigned_technician_ids, 1) > 0
  AND er.start_diagnosis_at IS NOT NULL
  AND er.end_diagnosis_at IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.technician_interventions existing
    WHERE existing.equipment_id = er.id
      AND existing.technician_id = tech_id
      AND existing.stage = 'DIAGNOSTICO'
  );

-- Servicios / Mantenimientos previos completados
INSERT INTO public.technician_interventions (
  equipment_id,
  technician_id,
  stage,
  assigned_at,
  started_at,
  completed_at,
  business_days_elapsed,
  technician_comments,
  outcome,
  supervisor_notes
)
SELECT
  er.id,
  tech_id,
  'SERVICIO'::public.intervention_stage_enum,
  er.start_maintenance_at,
  er.start_maintenance_at,
  er.end_maintenance_at,
  public.calculate_business_days(er.start_maintenance_at, er.end_maintenance_at),
  er.additional_observations,
  'COMPLETADA'::public.intervention_outcome_enum,
  'Registro migrado automáticamente desde historial previo'
FROM public.equipment_records er
CROSS JOIN LATERAL unnest(er.assigned_technician_ids) AS tech_id
WHERE er.assigned_technician_ids IS NOT NULL
  AND array_length(er.assigned_technician_ids, 1) > 0
  AND er.start_maintenance_at IS NOT NULL
  AND er.end_maintenance_at IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.technician_interventions existing
    WHERE existing.equipment_id = er.id
      AND existing.technician_id = tech_id
      AND existing.stage = 'SERVICIO'
  );
