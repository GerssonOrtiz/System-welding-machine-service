# Plan por Fases: Tabla de Intervenciones y Evaluación de Técnicos en Supabase

> **Objetivo:** Diseñar e implementar una nueva tabla en Supabase (`public.technician_interventions`) junto con sus triggers, RPCs analíticas, endpoints y vistas UI para registrar cada intervención de los técnicos (en **Diagnóstico** y **Servicio**), medir tiempos reales y efectivos, almacenar sus comentarios técnicos y evaluar rendimiento, efectividad y calidad.

---

## Diagnóstico de la Arquitectura Actual

Actualmente en SYNAPSE:
1. La tabla `public.technicians` (`007_technicians.sql`) solo almacena el catálogo maestro (`id`, `name`, `is_active`, `created_at`).
2. La tabla `public.equipment_records` (`003_equipment_records.sql`, modificada en `007_technicians.sql`) únicamente guarda `assigned_technician_ids INTEGER[]`.
3. En `app/api/equipment/[id]/update-status/route.ts`, al cambiar de estado y enviar `assigned_technician_ids`, el arreglo **se sobrescribe**. Esto provoca las siguientes brechas:
   - **Pérdida de trazabilidad por etapa:** Si un técnico realiza el diagnóstico y otro realiza el mantenimiento/servicio, se pierde el registro de quién hizo el diagnóstico.
   - **Sin tiempos por técnico:** `equipment_records` guarda timestamps globales (`start_diagnosis_at`, `end_diagnosis_at`, `start_maintenance_at`, `end_maintenance_at`), pero no mide la duración individual por técnico, pausas por espera de repuestos ni reasignaciones.
   - **Comentarios desvinculados del técnico:** `status_history.notes` registra al usuario operador que ejecutó el cambio de estado (`changed_by_id`), no necesariamente al técnico que intervino la máquina.
   - **Sin métricas de efectividad:** No existe registro de retrabajos, cumplimiento frente a tiempos objetivo/percentiles por modelo, ni evaluación de calidad.

---

## Fase 1: Diseño del Esquema en Supabase (Migración `029_technician_interventions.sql`)

### 1.1 Nueva Tabla: `public.technician_interventions`

Cada fila representa **una intervención específica de un técnico sobre un equipo en una etapa determinada** (`DIAGNOSTICO` o `SERVICIO`). Si dos técnicos participan juntos en un mantenimiento, se crean dos registros vinculados al mismo `equipment_id` y etapa, permitiendo medir carga compartida y desempeño individual.

```sql
-- Tipos enumerados para estandarizar etapas y resultados
CREATE TYPE public.intervention_stage_enum AS ENUM (
  'DIAGNOSTICO',
  'SERVICIO'
);

CREATE TYPE public.intervention_outcome_enum AS ENUM (
  'EN_PROGRESO',
  'PAUSADA_REPUESTOS',
  'COMPLETADA',
  'REASIGNADA',
  'RECHAZADA',
  'CANCELADA'
);

CREATE TABLE public.technician_interventions (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- 1. Relaciones principales
  equipment_id            UUID NOT NULL REFERENCES public.equipment_records(id) ON DELETE CASCADE,
  technician_id           INTEGER NOT NULL REFERENCES public.technicians(id) ON DELETE RESTRICT,
  stage                   public.intervention_stage_enum NOT NULL,
  is_lead_technician      BOOLEAN NOT NULL DEFAULT true,

  -- 2. Trazabilidad de workflow y auditoría
  started_from_status     TEXT,
  ended_at_status         TEXT,
  status_history_start_id BIGINT REFERENCES public.status_history(id) ON DELETE SET NULL,
  status_history_end_id   BIGINT REFERENCES public.status_history(id) ON DELETE SET NULL,

  -- 3. Control de tiempos (en UTC) y productividad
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
  business_days_elapsed   NUMERIC(6,2), -- Calculado considerando public.non_business_days

  -- 4. Comentarios y contexto técnico
  technician_comments     TEXT,         -- Hallazgos, diagnóstico o detalle de reparación del técnico
  failure_category        VARCHAR(80),  -- Ej: POTENCIA, ELECTRONICA, BOBINADO, ALIMENTADOR, CALIBRACION
  complexity_level        SMALLINT CHECK (complexity_level BETWEEN 1 AND 3), -- 1: Baja, 2: Media, 3: Alta

  -- 5. Evaluación, efectividad y calidad
  outcome                 public.intervention_outcome_enum NOT NULL DEFAULT 'EN_PROGRESO',
  sla_target_minutes      INTEGER,      -- Meta estimada (ej. p80 del modelo/etapa)
  is_on_time              BOOLEAN,      -- TRUE si effective_minutes <= sla_target_minutes
  rework_required         BOOLEAN NOT NULL DEFAULT false, -- TRUE si volvió por garantía o re-diagnóstico
  rework_reason           TEXT,
  parts_accuracy_ok       BOOLEAN,      -- Si el diagnóstico de repuestos fue certero
  quality_score           SMALLINT CHECK (quality_score BETWEEN 1 AND 5), -- Evaluación 1-5
  supervisor_notes        TEXT,         -- Retroalimentación del jefe de taller / ODP
  evaluated_by            UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  evaluated_at            TIMESTAMPTZ,

  -- 6. Metadatos
  created_by              UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 1.2 Restricciones e Índices de Rendimiento

- **Evitar duplicados activos:** Un mismo técnico no debe tener dos intervenciones `'EN_PROGRESO'` simultáneas en el mismo equipo y etapa:
  ```sql
  CREATE UNIQUE INDEX idx_tech_interv_active_unique
    ON public.technician_interventions (equipment_id, technician_id, stage)
    WHERE outcome = 'EN_PROGRESO';
  ```
- **Índices para consultas de dashboard y expediente:**
  ```sql
  CREATE INDEX idx_tech_interv_technician_stage_date
    ON public.technician_interventions (technician_id, stage, started_at DESC);

  CREATE INDEX idx_tech_interv_equipment
    ON public.technician_interventions (equipment_id, stage);

  CREATE INDEX idx_tech_interv_outcome_completed
    ON public.technician_interventions (outcome, completed_at DESC)
    WHERE completed_at IS NOT NULL;
  ```

### 1.3 Seguridad y Políticas RLS (Patrón InitPlan de Migración `028`)

Siguiendo `028_performance_rls_rpcs_indexes.sql`, se usan `get_current_user_role()` e `is_superadmin()` envueltos en `(SELECT ...)`:

- **SELECT:** Cualquier usuario autenticado con rol activo (`(SELECT public.get_current_user_role()) IS NOT NULL`).
- **INSERT / UPDATE:** Roles operativos autorizados (`'superadmin'`, `'admin'`, `'operaciones'`) o `service_role`.
- **DELETE:** Restringido exclusivamente a `(SELECT public.is_superadmin())` para preservar la integridad histórica de evaluaciones.

### Entregables de Fase 1
- Archivo SQL `supabase/migrations/029_technician_interventions.sql`.
- Trigger `set_updated_at` reutilizando `public.update_updated_at()`.
- Actualización de `types/database.types.ts` con los tipos de `technician_interventions`.

---

## Fase 2: Automatización, Días Hábiles y RPCs Analíticas

### 2.1 Cálculo de Días Hábiles y Pausa por Repuestos
- **Pausa automática:** Cuando el equipo pasa a `'En espera de repuesto'`, la intervención activa en curso puede marcar `paused_at = NOW()` y `outcome = 'PAUSADA_REPUESTOS'`. Al reanudar (`'En diagnóstico'` o `'En mantenimiento'`), se acumula `(NOW() - paused_at)` en `paused_minutes` y se limpia `paused_at`.
- **Días hábiles:** Función auxiliar en PostgreSQL que descuenta fines de semana y fechas registradas en `public.non_business_days` (`020_non_business_days.sql`) para poblar `business_days_elapsed` al cerrar la intervención.

### 2.2 Backfill Inicial (Opcional para Datos Históricos)
Script SQL idempotente que reconstruye intervenciones históricas aproximadas a partir de `equipment_records` + `status_history`:
- Para equipos con `assigned_technician_ids` no vacío:
  - Si tienen `start_diagnosis_at` y `end_diagnosis_at`, insertar intervención `'DIAGNOSTICO'` con `outcome = 'COMPLETADA'`.
  - Si tienen `start_maintenance_at` y `end_maintenance_at`, insertar intervención `'SERVICIO'` con `outcome = 'COMPLETADA'`.
- Marcar con una nota en `supervisor_notes = 'Registro migrado automáticamente desde historial previo'` para distinguir datos históricos de los capturados en vivo.

### 2.3 RPCs `SECURITY INVOKER` en PostgreSQL

Siguiendo el patrón de `028_performance_rls_rpcs_indexes.sql`, crear funciones agregadas en BD para evitar traer miles de filas al servidor Next.js:

1. **`get_technician_performance_summary(p_start_date TIMESTAMPTZ, p_end_date TIMESTAMPTZ, p_stage TEXT DEFAULT NULL, p_technician_id INTEGER DEFAULT NULL)`**
   Retorna por cada técnico:
   - `technician_id`, `technician_name`, `is_active`
   - `total_interventions`, `diagnosis_count`, `service_count`
   - `completed_count`, `in_progress_count`, `reassigned_count`
   - `avg_effective_minutes`, `avg_business_days`
   - `on_time_rate` (% de intervenciones con `is_on_time = true`)
   - `rework_rate` (% de intervenciones con `rework_required = true`)
   - `avg_quality_score` (promedio de `quality_score`)
   - `last_intervention_at`

2. **`get_technician_equipment_log(p_technician_id INTEGER, p_limit INTEGER DEFAULT 50, p_offset INTEGER DEFAULT 0)`**
   Retorna el detalle de equipos intervenidos con join a `equipment_records` (`fr_number`, `brand`, `model`, `serial_number`, `client_name`, `service_type`) y sus comentarios/tiempos/evaluación.

### Entregables de Fase 2
- Migración `030_technician_rpcs_and_backfill.sql` (o integrada en `029`).
- Validación de planes de ejecución con `EXPLAIN ANALYZE`.

---

## Fase 3: Integración en Capa API (Next.js App Router)

### 3.1 Actualización del Flujo de Estados (`POST /api/equipment/[id]/update-status`)
En `app/api/equipment/[id]/update-status/route.ts` y `lib/validations/equipment.schema.ts`:
- Aceptar campos opcionales en el payload:
  - `technician_comments` (texto específico de la labor técnica)
  - `failure_category` (categoría de falla)
  - `complexity_level` (1-3)
- **Al entrar a `'En diagnóstico'` o `'En mantenimiento'`:**
  - Por cada `technician_id` en `assigned_technician_ids`, insertar (o reanudar si estaba en `'PAUSADA_REPUESTOS'`) una fila en `technician_interventions` con la etapa correspondiente (`'DIAGNOSTICO'` o `'SERVICIO'`), vinculando `status_history_start_id`.
- **Al salir de `'En diagnóstico'` (ej. hacia `'Pendiente de aprobación'`) o salir de `'En mantenimiento'` (hacia `'Servicio culminado'` / `'Entregado'`):**
  - Cerrar las intervenciones `'EN_PROGRESO'` de esa etapa (`completed_at = NOW()`, `outcome = 'COMPLETADA'`, `technician_comments`, `ended_at_status`, `status_history_end_id`), calculando `is_on_time` contra el `sla_target_minutes` (si existe benchmark del modelo) y `business_days_elapsed`.
- **Compatibilidad:** Mantener `equipment_records.assigned_technician_ids` actualizado para no romper `PizarraBoard`, `PizarraCard` ni `equipment_with_status`.

### 3.2 Nuevos Endpoints de Consulta y Evaluación
Siguiendo las convenciones de `lib/api/auth.ts` (`requireAuth`, verificación de roles):

1. **`GET /api/stats/technicians`**
   - Parámetros query: `startDate`, `endDate`, `stage` (`DIAGNOSTICO` | `SERVICIO`), `technicianId`.
   - Roles permitidos: `superadmin`, `admin`, `operaciones`, `visualizador`.
   - Invoca `supabase.rpc('get_technician_performance_summary', ...)`.

2. **`GET /api/stats/technicians/[id]`**
   - Retorna el perfil de métricas del técnico + listado paginado de equipos intervenidos (`get_technician_equipment_log`) + últimos comentarios técnicos.

3. **`PATCH /api/technicians/interventions/[id]/evaluate`**
   - Roles permitidos: `superadmin`, `admin`, `operaciones`.
   - Permite registrar o actualizar: `quality_score` (1–5), `supervisor_notes`, `rework_required`, `rework_reason`, `parts_accuracy_ok`, `complexity_level`, guardando `evaluated_by` y `evaluated_at`.

4. **`GET /api/equipment/[id]/details`**
   - Incluir `technician_interventions` (con nombre de técnico) en el `Promise.all` existente para mostrar el historial técnico en el expediente del equipo.

### Entregables de Fase 3
- Schemas Zod en `lib/validations/technician-intervention.schema.ts` y actualización de `equipment.schema.ts`.
- Actualización de `app/api/equipment/[id]/update-status/route.ts` y `details/route.ts`.
- Nuevas rutas en `app/api/stats/technicians/` y `app/api/technicians/interventions/[id]/evaluate/route.ts`.

---

## Fase 4: Interfaz de Usuario (Captura + Dashboard de Evaluación)

### 4.1 Captura en Flujo Operativo (`StatusChangeModal.tsx`)
- Cuando el estado origen o destino corresponda a **Diagnóstico** o **Mantenimiento / Servicio culminado**:
  - Mostrar selector de **Categoría de Falla** (`failure_category`) y **Complejidad** (`complexity_level`: Baja / Media / Alta).
  - Diferenciar claramente el campo de **Comentarios Técnicos** (`technician_comments`) que quedará ligado a los técnicos asignados en esa etapa.

### 4.2 Vista en Expediente del Equipo (`EquipmentDetail`)
- Nueva sección o pestaña **"Intervenciones Técnicas"**:
  - Tarjeta separada para **Diagnóstico** y para **Servicio**, mostrando: técnico(s) asignado(s), fecha inicio/fin, duración efectiva, días hábiles, comentarios técnicos y estado (`COMPLETADA`, `PAUSADA_REPUESTOS`, `REASIGNADA`).
  - Botón **"Evaluar intervención"** (visible para `admin` / `superadmin` / `operaciones`) que abre un popover/modal rápido para asignar calificación (1–5 estrellas), marcar si requirió retrabajo y dejar notas de evaluación.

### 4.3 Dashboard de Rendimiento y Evaluación de Técnicos
- Nueva ruta o pestaña en el módulo analítico (ej. `/estadisticas/tecnicos` o integrada junto a `AuditoriaModelos`):
  - **Filtros globales:** Rango de fechas, Etapa (`Todas` | `Diagnóstico` | `Servicio`), Técnico específico.
  - **KPIs Generales:** Total intervenciones, Tiempo promedio de diagnóstico, Tiempo promedio de servicio, % Cumplimiento SLA, % Retrabajo, Calificación promedio.
  - **Tabla / Ranking Comparativo de Técnicos:** Equipos en diagnóstico, equipos en servicio, tiempo efectivo promedio, tasa de retrabajo y puntuación promedio.
  - **Bitácora de Equipos y Comentarios:** Tabla filtrable con `FR`, `Marca/Modelo`, `Etapa`, `Duración efectiva`, `Comentarios del técnico`, `Calificación` y acceso directo al expediente del equipo.

### Entregables de Fase 4
- Actualización de `components/equipment/StatusChangeModal.tsx` y vista de detalle de equipo.
- Componentes del dashboard técnico (respetando el sistema de diseño *Cyber Glassmorphism* documentado en `vault_context/Arquitectura/Cyber Glassmorphism.md`).

---

## Fase 5: Validación, Pruebas y Despliegue Seguro

### 5.1 Checklist de Base de Datos y Seguridad
- [ ] Ejecutar migración en entorno de pruebas/staging y verificar que es idempotente.
- [ ] Verificar políticas RLS por rol: confirmar que `visualizador` puede consultar métricas pero **no** insertar/editar evaluaciones ni intervenciones.
- [ ] Confirmar que `status_history` mantiene su inmutabilidad y que el índice parcial único `idx_tech_interv_active_unique` impide duplicados activos.

### 5.2 Pruebas Funcionales y de Regresión
- [ ] **Caso 1 (Técnicos distintos):** Técnico A realiza `En diagnóstico` y Técnico B realiza `En mantenimiento` → verificar que ambos registros permanecen intactos en `technician_interventions` con sus tiempos y comentarios independientes.
- [ ] **Caso 2 (Espera de repuestos):** Equipo pasa de `En mantenimiento` a `En espera de repuesto` y luego regresa a `En mantenimiento` → verificar que `paused_minutes` descuenta el tiempo de espera y `effective_minutes` refleja solo el tiempo real de trabajo.
- [ ] **Caso 3 (Trabajo en pareja):** Dos técnicos asignados simultáneamente → verificar que ambos reciben su registro y pueden ser consultados individualmente.
- [ ] **Caso 4 (Evaluación y retrabajo):** Supervisor califica una intervención con `quality_score` y `rework_required = true` → verificar que el dashboard actualiza `avg_quality_score` y `rework_rate`.

### 5.3 Verificación Técnica Final
- [ ] `npm run typecheck` / `tsc --noEmit` sin errores tras regenerar o actualizar `types/database.types.ts`.
- [ ] Actualizar la documentación en `vault_context/Database/` y `vault_context/00_Index/MOC.md` al finalizar la implementación.
