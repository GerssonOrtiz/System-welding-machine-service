-- 028_performance_rls_rpcs_indexes.sql
-- Optimizaciones de rendimiento en BD:
-- 1. Funciones RLS STABLE + InitPlan (SELECT ...) para evitar evaluación por fila
-- 2. Extensión pg_trgm + índices GIN para búsqueda ILIKE '%...%' y assigned_technician_ids
-- 3. Optimización de vista equipment_with_status (LEFT JOIN LATERAL + security_invoker)
-- 4. RPCs SECURITY INVOKER para /api/stats, /api/stats/models, /api/clients, /api/catalog/brands, /api/catalog/models

-- ─────────────────────────────────────────
-- 1. FUNCIONES HELPER RLS (STABLE + search_path fijo)
-- ─────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT AS $$
  SELECT role::TEXT
  FROM public.user_profiles
  WHERE id = (SELECT auth.uid()) AND is_active = true
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(
    (
      SELECT is_superadmin
      FROM public.user_profiles
      WHERE id = (SELECT auth.uid()) AND is_active = true
    ),
    false
  )
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

-- ─────────────────────────────────────────
-- 2. POLÍTICAS RLS CON INITPLAN (SELECT ...)
-- ─────────────────────────────────────────

-- user_profiles
DROP POLICY IF EXISTS "user_profiles_select" ON public.user_profiles;
CREATE POLICY "user_profiles_select"
  ON public.user_profiles FOR SELECT
  USING (id = (SELECT auth.uid()) OR (SELECT public.is_superadmin()));

DROP POLICY IF EXISTS "user_profiles_write" ON public.user_profiles;
CREATE POLICY "user_profiles_write"
  ON public.user_profiles FOR ALL
  USING ((SELECT public.is_superadmin()))
  WITH CHECK ((SELECT public.is_superadmin()));

-- workflow_states
DROP POLICY IF EXISTS "workflow_states_select" ON public.workflow_states;
CREATE POLICY "workflow_states_select"
  ON public.workflow_states FOR SELECT
  USING ((SELECT public.get_current_user_role()) IS NOT NULL);

DROP POLICY IF EXISTS "workflow_states_write" ON public.workflow_states;
CREATE POLICY "workflow_states_write"
  ON public.workflow_states FOR ALL
  USING ((SELECT public.is_superadmin()))
  WITH CHECK ((SELECT public.is_superadmin()));

-- workflow_transitions
DROP POLICY IF EXISTS "workflow_transitions_select" ON public.workflow_transitions;
CREATE POLICY "workflow_transitions_select"
  ON public.workflow_transitions FOR SELECT
  USING ((SELECT public.get_current_user_role()) IS NOT NULL);

DROP POLICY IF EXISTS "workflow_transitions_write" ON public.workflow_transitions;
CREATE POLICY "workflow_transitions_write"
  ON public.workflow_transitions FOR ALL
  USING ((SELECT public.is_superadmin()))
  WITH CHECK ((SELECT public.is_superadmin()));

-- equipment_records
DROP POLICY IF EXISTS "equipment_select" ON public.equipment_records;
CREATE POLICY "equipment_select"
  ON public.equipment_records FOR SELECT
  USING ((SELECT public.get_current_user_role()) IS NOT NULL);

DROP POLICY IF EXISTS "equipment_insert" ON public.equipment_records;
CREATE POLICY "equipment_insert"
  ON public.equipment_records FOR INSERT
  WITH CHECK (
    (SELECT public.get_current_user_role()) IN ('superadmin', 'admin', 'recepcion')
  );

DROP POLICY IF EXISTS "equipment_update" ON public.equipment_records;
CREATE POLICY "equipment_update"
  ON public.equipment_records FOR UPDATE
  USING (
    (SELECT public.get_current_user_role()) IN ('superadmin', 'admin', 'operaciones', 'recepcion', 'almacen')
  );

DROP POLICY IF EXISTS "equipment_delete" ON public.equipment_records;
CREATE POLICY "equipment_delete"
  ON public.equipment_records FOR DELETE
  USING (
    (SELECT public.get_current_user_role()) IN ('superadmin', 'admin')
  );

-- status_history
DROP POLICY IF EXISTS "history_select" ON public.status_history;
CREATE POLICY "history_select"
  ON public.status_history FOR SELECT
  USING ((SELECT public.get_current_user_role()) IS NOT NULL);

DROP POLICY IF EXISTS "history_insert_authorized_only" ON public.status_history;
CREATE POLICY "history_insert_authorized_only"
  ON public.status_history FOR INSERT
  WITH CHECK (
    (SELECT auth.role()) = 'service_role'
    OR (SELECT public.is_superadmin())
  );

-- technicians
DROP POLICY IF EXISTS "technicians_select" ON public.technicians;
CREATE POLICY "technicians_select"
  ON public.technicians FOR SELECT
  USING ((SELECT auth.role()) = 'authenticated');

DROP POLICY IF EXISTS "technicians_write" ON public.technicians;
CREATE POLICY "technicians_write"
  ON public.technicians FOR ALL
  USING ((SELECT public.is_superadmin()))
  WITH CHECK ((SELECT public.is_superadmin()));

-- catalog_brands, catalog_models, parts_catalog, part_compatibilities
DROP POLICY IF EXISTS "Allow all for superadmin" ON public.catalog_brands;
CREATE POLICY "Allow all for superadmin" ON public.catalog_brands
  FOR ALL TO authenticated
  USING ((SELECT public.is_superadmin()) OR (SELECT public.get_current_user_role()) = 'superadmin');

DROP POLICY IF EXISTS "Allow all for superadmin" ON public.catalog_models;
CREATE POLICY "Allow all for superadmin" ON public.catalog_models
  FOR ALL TO authenticated
  USING ((SELECT public.is_superadmin()) OR (SELECT public.get_current_user_role()) = 'superadmin');

DROP POLICY IF EXISTS "Allow all for superadmin" ON public.parts_catalog;
CREATE POLICY "Allow all for superadmin" ON public.parts_catalog
  FOR ALL TO authenticated
  USING ((SELECT public.is_superadmin()) OR (SELECT public.get_current_user_role()) = 'superadmin');

DROP POLICY IF EXISTS "Allow all for superadmin" ON public.part_compatibilities;
CREATE POLICY "Allow all for superadmin" ON public.part_compatibilities
  FOR ALL TO authenticated
  USING ((SELECT public.is_superadmin()) OR (SELECT public.get_current_user_role()) = 'superadmin');

-- non_business_days
DROP POLICY IF EXISTS "non_business_days_select" ON public.non_business_days;
CREATE POLICY "non_business_days_select"
  ON public.non_business_days FOR SELECT
  USING ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "non_business_days_insert" ON public.non_business_days;
CREATE POLICY "non_business_days_insert"
  ON public.non_business_days FOR INSERT
  WITH CHECK ((SELECT public.is_superadmin()));

DROP POLICY IF EXISTS "non_business_days_update" ON public.non_business_days;
CREATE POLICY "non_business_days_update"
  ON public.non_business_days FOR UPDATE
  USING ((SELECT public.is_superadmin()));

DROP POLICY IF EXISTS "non_business_days_delete" ON public.non_business_days;
CREATE POLICY "non_business_days_delete"
  ON public.non_business_days FOR DELETE
  USING ((SELECT public.is_superadmin()));

-- ─────────────────────────────────────────
-- 3. ÍNDICES PG_TRGM Y GIN PARA BÚSQUEDAS Y TÉCNICOS
-- ─────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_equipment_fr_trgm
  ON public.equipment_records USING gin (fr_number gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_equipment_client_trgm
  ON public.equipment_records USING gin (client_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_equipment_brand_trgm
  ON public.equipment_records USING gin (brand gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_equipment_model_trgm
  ON public.equipment_records USING gin (model gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_equipment_serial_trgm
  ON public.equipment_records USING gin (serial_number gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_equipment_assigned_techs_gin
  ON public.equipment_records USING gin (assigned_technician_ids);

CREATE INDEX IF NOT EXISTS idx_status_history_new_status_ts
  ON public.status_history (new_status, timestamp DESC);

-- ─────────────────────────────────────────
-- 4. VISTA equipment_with_status (LEFT JOIN LATERAL)
-- ─────────────────────────────────────────

DROP VIEW IF EXISTS public.equipment_with_status;
CREATE VIEW public.equipment_with_status
WITH (security_invoker = true) AS
SELECT
  er.*,
  ws.name  AS status_name,
  ws.color AS status_color,
  ws.is_terminal,
  EXTRACT(DAY FROM NOW() - er.date_in)::INTEGER AS days_elapsed,
  CASE
    WHEN er.pending_approval_at IS NOT NULL THEN EXTRACT(DAY FROM er.pending_approval_at - er.date_in)::INTEGER
    ELSE EXTRACT(DAY FROM NOW() - er.date_in)::INTEGER
  END AS phase_1_days,
  CASE
    WHEN er.pending_approval_at IS NULL THEN 0
    WHEN er.approval_at IS NOT NULL THEN EXTRACT(DAY FROM er.approval_at - er.pending_approval_at)::INTEGER
    ELSE EXTRACT(DAY FROM NOW() - er.pending_approval_at)::INTEGER
  END AS phase_2_days,
  CASE
    WHEN er.approval_at IS NULL THEN 0
    WHEN er.finalized_at IS NOT NULL THEN EXTRACT(DAY FROM er.finalized_at - er.approval_at)::INTEGER
    ELSE EXTRACT(DAY FROM NOW() - er.approval_at)::INTEGER
  END AS phase_3_days,
  tech.assigned_technicians
FROM public.equipment_records er
JOIN public.workflow_states ws ON ws.id = er.current_status_id
LEFT JOIN LATERAL (
  SELECT array_agg(t.name) AS assigned_technicians
  FROM public.technicians t
  WHERE t.id = ANY(er.assigned_technician_ids)
) tech ON true;

-- ─────────────────────────────────────────
-- 5. RPCs SECURITY INVOKER PARA STATS Y CATÁLOGOS
-- ─────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_workshop_stats()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result JSONB;
  v_first_day_of_month TIMESTAMPTZ := date_trunc('month', NOW());
  v_thirty_days_ago TIMESTAMPTZ := NOW() - INTERVAL '30 days';
BEGIN
  WITH base AS (
    SELECT
      er.id,
      er.fr_number,
      COALESCE(NULLIF(er.client_name, ''), 'DESCONOCIDO') AS client_name,
      COALESCE(NULLIF(er.brand, ''), 'SIN MARCA') AS brand_label,
      COALESCE(NULLIF(er.brand, ''), 'S/M') AS brand_short,
      COALESCE(er.model, '') AS model,
      er.service_type::TEXT AS service_type,
      er.date_in,
      er.assigned_technician_ids,
      ws.name AS status_name,
      COALESCE(ws.color, '#6B7280') AS status_color,
      ws.is_terminal,
      EXTRACT(DAY FROM NOW() - er.date_in)::INTEGER AS days_elapsed
    FROM public.equipment_records er
    JOIN public.workflow_states ws ON ws.id = er.current_status_id
  ),
  totals AS (
    SELECT
      COUNT(*)::INTEGER AS total_registered,
      COUNT(*) FILTER (WHERE NOT is_terminal)::INTEGER AS total_active,
      COUNT(*) FILTER (WHERE NOT is_terminal AND days_elapsed > 5)::INTEGER AS total_delayed
    FROM base
  ),
  delayed AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'fr_number', fr_number,
      'client_name', client_name,
      'status_name', status_name,
      'days_elapsed', days_elapsed
    )), '[]'::jsonb) AS items
    FROM base
    WHERE NOT is_terminal AND days_elapsed > 5
  ),
  by_status AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'status_name', status_name,
      'count', cnt,
      'color', status_color
    )), '[]'::jsonb) AS items
    FROM (
      SELECT status_name, MIN(status_color) AS status_color, COUNT(*)::INTEGER AS cnt
      FROM base
      GROUP BY status_name
    ) s
  ),
  by_service_type AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'service_type', service_type,
      'count', cnt
    )), '[]'::jsonb) AS items
    FROM (
      SELECT service_type, COUNT(*)::INTEGER AS cnt
      FROM base
      GROUP BY service_type
    ) st
  ),
  by_brand AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'brand', brand_label,
      'count', cnt
    ) ORDER BY cnt DESC), '[]'::jsonb) AS items
    FROM (
      SELECT brand_label, COUNT(*)::INTEGER AS cnt
      FROM base
      GROUP BY brand_label
      ORDER BY cnt DESC
      LIMIT 10
    ) b
  ),
  by_technician AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'name', tech_name,
      'count', cnt
    ) ORDER BY cnt DESC), '[]'::jsonb) AS items
    FROM (
      SELECT t.name AS tech_name, COUNT(*)::INTEGER AS cnt
      FROM base b
      CROSS JOIN LATERAL unnest(b.assigned_technician_ids) AS tid
      JOIN public.technicians t ON t.id = tid
      WHERE NOT b.is_terminal
      GROUP BY t.name
      ORDER BY cnt DESC
    ) tc
  ),
  company_totals AS (
    SELECT client_name, COUNT(*)::INTEGER AS total
    FROM base
    GROUP BY client_name
  ),
  company_status AS (
    SELECT client_name, jsonb_agg(jsonb_build_object('status', status_name, 'count', cnt)) AS by_status
    FROM (
      SELECT client_name, status_name, COUNT(*)::INTEGER AS cnt
      FROM base
      GROUP BY client_name, status_name
    ) cs
    GROUP BY client_name
  ),
  company_brand AS (
    SELECT client_name, jsonb_agg(jsonb_build_object('brand', brand_short, 'count', cnt) ORDER BY cnt DESC) AS by_brand
    FROM (
      SELECT client_name, brand_short, COUNT(*)::INTEGER AS cnt
      FROM base
      GROUP BY client_name, brand_short
    ) cb
    GROUP BY client_name
  ),
  company_models AS (
    SELECT client_name, jsonb_agg(jsonb_build_object('model', model, 'count', cnt) ORDER BY cnt DESC) AS top_models
    FROM (
      SELECT
        client_name,
        model,
        COUNT(*)::INTEGER AS cnt,
        ROW_NUMBER() OVER (PARTITION BY client_name ORDER BY COUNT(*) DESC) AS rn
      FROM base
      WHERE model <> '' AND UPPER(model) NOT IN ('N/A', 'SIN MODELO', '.', '-', 'S/M', 'S/N')
      GROUP BY client_name, model
    ) cm
    WHERE rn <= 5
    GROUP BY client_name
  ),
  company_recent AS (
    SELECT client_name, jsonb_agg(jsonb_build_object(
      'brand', brand_short,
      'model', COALESCE(NULLIF(model, ''), 'SIN MODELO'),
      'date_in', date_in,
      'fr_number', fr_number
    ) ORDER BY date_in DESC) AS recent_equipment
    FROM (
      SELECT
        client_name, brand_short, model, date_in, fr_number,
        ROW_NUMBER() OVER (PARTITION BY client_name ORDER BY date_in DESC) AS rn
      FROM base
    ) cr
    WHERE rn <= 10
    GROUP BY client_name
  ),
  by_company AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'name', ct.client_name,
      'total', ct.total,
      'by_status', COALESCE(cs.by_status, '[]'::jsonb),
      'by_brand', COALESCE(cb.by_brand, '[]'::jsonb),
      'top_models', COALESCE(cm.top_models, '[]'::jsonb),
      'recent_equipment', COALESCE(cr.recent_equipment, '[]'::jsonb)
    ) ORDER BY ct.total DESC), '[]'::jsonb) AS items
    FROM company_totals ct
    LEFT JOIN company_status cs ON cs.client_name = ct.client_name
    LEFT JOIN company_brand cb ON cb.client_name = ct.client_name
    LEFT JOIN company_models cm ON cm.client_name = ct.client_name
    LEFT JOIN company_recent cr ON cr.client_name = ct.client_name
  ),
  delivery_metrics AS (
    SELECT
      (SELECT COUNT(*)::INTEGER
       FROM public.status_history
       WHERE new_status = 'Entregado' AND timestamp >= v_first_day_of_month) AS delivered_this_month,
      COALESCE(
        (SELECT ROUND(AVG(EXTRACT(EPOCH FROM (sh.timestamp - er.date_in)) / 86400.0)::NUMERIC, 1)
         FROM public.status_history sh
         JOIN public.equipment_records er ON er.id = sh.equipment_id
         WHERE sh.new_status = 'Entregado' AND sh.timestamp >= v_thirty_days_ago),
        0
      ) AS avg_days_to_delivery
  )
  SELECT jsonb_build_object(
    'total_registered', t.total_registered,
    'total_active', t.total_active,
    'total_delayed', t.total_delayed,
    'delivered_this_month', dm.delivered_this_month,
    'avg_days_to_delivery', dm.avg_days_to_delivery,
    'by_status', bs.items,
    'by_service_type', bst.items,
    'by_brand', bb.items,
    'by_technician', bt.items,
    'by_company', bc.items,
    'delayed_equipment', d.items
  ) INTO v_result
  FROM totals t, delivery_metrics dm, by_status bs, by_service_type bst, by_brand bb, by_technician bt, by_company bc, delayed d;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_model_stats(
  p_brand TEXT DEFAULT NULL,
  p_service_type TEXT DEFAULT NULL
)
RETURNS TABLE (
  brand TEXT,
  model TEXT,
  total_services BIGINT,
  completed_services BIGINT,
  avg_total_days NUMERIC,
  median_total_days NUMERIC,
  delayed_rate NUMERIC
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  WITH filtered AS (
    SELECT
      UPPER(COALESCE(NULLIF(TRIM(er.brand), ''), 'S/M')) AS brand,
      UPPER(COALESCE(NULLIF(TRIM(er.model), ''), 'S/M')) AS model,
      (ws.is_terminal OR er.finalized_at IS NOT NULL) AS is_done,
      CASE
        WHEN er.finalized_at IS NOT NULL AND er.date_in IS NOT NULL AND er.finalized_at >= er.date_in
          THEN ROUND((EXTRACT(EPOCH FROM (er.finalized_at - er.date_in)) / 86400.0)::NUMERIC, 1)
        ELSE NULL
      END AS finalized_days,
      CASE
        WHEN er.finalized_at IS NULL AND er.date_in IS NOT NULL AND NOW() >= er.date_in
          THEN ROUND((EXTRACT(EPOCH FROM (NOW() - er.date_in)) / 86400.0)::NUMERIC, 1)
        ELSE NULL
      END AS elapsed_days
    FROM public.equipment_records er
    JOIN public.workflow_states ws ON ws.id = er.current_status_id
    WHERE (p_brand IS NULL OR er.brand ILIKE p_brand)
      AND (p_service_type IS NULL OR er.service_type::TEXT = p_service_type)
  )
  SELECT
    f.brand,
    f.model,
    COUNT(*)::BIGINT AS total_services,
    COUNT(*) FILTER (WHERE f.is_done)::BIGINT AS completed_services,
    ROUND(AVG(f.finalized_days), 1) AS avg_total_days,
    ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY f.finalized_days))::NUMERIC, 1) AS median_total_days,
    COALESCE(
      ROUND(
        (COUNT(*) FILTER (WHERE COALESCE(f.finalized_days, f.elapsed_days) > 5)::NUMERIC / NULLIF(COUNT(*), 0)) * 100.0,
        1
      ),
      0
    ) AS delayed_rate
  FROM filtered f
  GROUP BY f.brand, f.model
  ORDER BY total_services DESC;
$$;

CREATE OR REPLACE FUNCTION public.get_distinct_clients()
RETURNS TABLE (client_name TEXT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT er.client_name
  FROM public.equipment_records er
  WHERE er.client_name IS NOT NULL AND er.client_name <> ''
  ORDER BY er.client_name ASC;
$$;

CREATE OR REPLACE FUNCTION public.get_distinct_brands()
RETURNS TABLE (brand TEXT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT b AS brand
  FROM (
    SELECT name AS b FROM public.catalog_brands
    UNION
    SELECT brand AS b FROM public.equipment_records
  ) combined
  WHERE b IS NOT NULL AND b <> '' AND b <> 'S/M'
  ORDER BY b ASC;
$$;

CREATE OR REPLACE FUNCTION public.get_distinct_models(p_brand TEXT DEFAULT NULL)
RETURNS TABLE (model TEXT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT m AS model
  FROM (
    SELECT cm.name AS m
    FROM public.catalog_models cm
    JOIN public.catalog_brands cb ON cb.id = cm.brand_id
    WHERE p_brand IS NULL OR cb.name ILIKE p_brand
    UNION
    SELECT er.model AS m
    FROM public.equipment_records er
    WHERE p_brand IS NULL OR er.brand ILIKE p_brand
  ) combined
  WHERE m IS NOT NULL AND m <> '' AND m <> 'S/M'
  ORDER BY m ASC;
$$;
