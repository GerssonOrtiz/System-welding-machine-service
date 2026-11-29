# Flujo de Recepción y Cotizaciones Paralelas — SYNAPSE v2.6.1

> **Fuente:** Código fuente real (`app/(dashboard)/equipos/page.tsx`, `components/equipment/EquipmentForm.tsx`, `app/api/equipment/create/route.ts`, `app/api/equipment/[id]/update/route.ts`, `app/api/equipment/[id]/update-quote-status/route.ts`, `supabase/migrations/027_quote_status_parallel.sql`).  
> **Clasificación:** **[Confirmado en código fuente]**

---

## 1. Visión General del Rol `recepcion`

El rol `recepcion` es el punto de entrada y cierre físico del equipo con el cliente. Según `types/user.ts` y `types/equipment.ts`:
- **Ruta de inicio (`ROLE_HOME_ROUTE`):** `/equipos`
- **Vistas habilitadas en Sidebar (`SIDEBAR_ITEMS_BY_ROLE`):** `equipos`, `pizarra`, `buscar`, `pronostico` (`/auditoria-modelos`), `dna`, `perfil`.
- **Visibilidad en tabla (`ROLE_RELEVANT_STATES.recepcion`):** Tiene visibilidad sobre los 11 estados configurados para seguimiento completo del ciclo de vida del equipo.
- **Permisos clave:** `canCreateEquipment` (`true`), `canEditInitialEquipment` (`true`), `canDeleteEquipment` (`false`), `canForceStatus` (`false`).

---

## 2. Subflujos Operativos de Recepción

```
[1. Ingreso (Individual o Lote)]
        │  EquipmentForm.tsx → POST /api/equipment/create
        │  Estado inicial: "En espera de diagnóstico"
        │  Estado paralelo cotización: quote_status = 'PENDIENTE'
        ▼
[2. Rectificación Inicial (Opcional)]
        │  PUT /api/equipment/[id]/update
        │  Solo permitido mientras esté en "En espera de diagnóstico"
        ▼
[3. Seguimiento Paralelo de Cotización (Mig. 027)]
        │  EquipmentDetail.tsx → POST /api/equipment/[id]/update-quote-status
        │  PENDIENTE ──▶ EN_COTIZACION ──▶ COTIZACION_LISTA
        │  (No bloquea ni altera current_status_id)
        ▼
[4. Aprobación de Presupuesto (Cuando aplica)]
        │  workflow_transitions: Pendiente de aprobación → Aprobado
        │  Roles permitidos: recepcion, admin, superadmin
        ▼
[5. Entrega Final al Cliente]
           workflow_transitions: Servicio culminado → Entregado (Terminal)
           Roles permitidos: recepcion, operaciones, admin, superadmin
```

---

## 3. Detalle Técnico por Etapa

### 3.1 Ingreso Individual y en Lote (`POST /api/equipment/create`)
1. **UI (`app/(dashboard)/equipos/page.tsx` + `components/equipment/EquipmentForm.tsx`):**
   - El botón **"Registrar nuevo equipo"** está habilitado para `recepcion`, `admin` y `superadmin`.
   - El formulario permite seleccionar o ingresar cliente (`ClientSelector.tsx` → `GET /api/clients`), agregar múltiples equipos (`Agregar otro equipo`) o clonar datos manteniendo el cliente (`Duplicar` — limpia `fr_number` y `serial_number`).
   - Cada ítem captura: `fr_number` (obligatorio, único en el lote y en BD), `service_type` (`GARANTIA_CABELAB`, `GARANTIA_ESAB`, `REVISION_GENERAL`), `brand` (`BrandSelector.tsx` → `GET /api/catalog/brands`), `model` (`ModelSelector.tsx` → `GET /api/catalog/models`), `serial_number`, `priority_level` (`0-3`), `client_report`, `accessories`, `condition_in` y `additional_observations`.
2. **Validación y Normalización en API:**
   - Valida con `createEquipmentSchema` (individual) o `createBatchEquipmentSchema` (lote, array `equipments` min 1) de `lib/validations/equipment.schema.ts`.
   - Normaliza textos a **MAYÚSCULAS**; asigna `'S/M'` si falta marca/modelo y `'N/S'` si falta número de serie.
   - Verifica duplicados de `fr_number` tanto en el payload (`400`) como en `equipment_records` (`409 Conflict`).
   - Obtiene el estado inicial desde `workflow_states` donde `is_initial = true` (`En espera de diagnóstico`).
   - Auto-registra marcas y modelos nuevos en `catalog_brands` y `catalog_models` si no existen.
   - Si ingresan `>= 2` equipos, genera un `batch_id` (`randomUUID()`) compartido.
3. **Notificación Consolidada (RFC 2822):**
   - Invoca `mailer.sendBatchEquipmentEntry({ client_name, equipments })` enviando **un único correo** con la tabla de todos los equipos del lote.
   - Persiste `email_thread_id` y `email_thread_subject` en todos los registros insertados; si falla Resend, retorna `success: true` con `warning` (sin rollback en BD).

### 3.2 Rectificación en Estado Inicial (`PUT /api/equipment/[id]/update`)
- `recepcion` **solo** puede editar un equipo si `workflow_states.is_initial === true` o `name === 'En espera de diagnóstico'`; en cualquier otro estado el endpoint devuelve `403 Forbidden`.
- Incluso en estado inicial, `recepcion` tiene bloqueada la edición de `report_number`, `report_url`, `service_report_url` y `vrd_certificate_url` (reservados para `admin` y `superadmin`).
- Si cambia `fr_number`, valida unicidad (`409 Conflict`); si cambia marca/modelo, auto-registra en catálogo.

### 3.3 Estado Paralelo de Cotización (`POST /api/equipment/[id]/update-quote-status`)
- Introducido en `supabase/migrations/027_quote_status_parallel.sql` y expuesto en `EquipmentDetail.tsx` para `recepcion`, `admin` y `superadmin`.
- Valores válidos (`QuoteStatus` en `types/equipment.ts`):
  - `PENDIENTE` — *Pendiente de Cotización* (valor por defecto)
  - `EN_COTIZACION` — *Cotizando / En Proceso*
  - `COTIZACION_LISTA` — *Cotización Lista*
- El endpoint valida con `updateQuoteStatusSchema` (Zod), actualiza `equipment_records.quote_status` y registra una entrada de auditoría en `status_history` conservando `previous_status === new_status` para trazabilidad sin alterar el flujo de taller.
- La vista `equipment_with_status` expone `quote_status` en todas las consultas de listado, búsqueda y detalle.

### 3.4 Búsqueda, Aprobación y Entrega Final
- **Búsqueda (`/buscar` y `/equipos`):** Usa `GET /api/equipment/search?q=...` con debounce de 300–350 ms para localizar equipos por FR, cliente, serie, marca o modelo.
- **Aprobación (`Pendiente de aprobación` → `Aprobado`):** Transición habilitada para `recepcion`, `admin` y `superadmin` en `006_seed_workflow.sql`.
- **Entrega al Cliente (`Servicio culminado` → `Entregado`):** Transición terminal habilitada para `recepcion`, `operaciones`, `admin` y `superadmin` en `024_unify_servicio_culminado_state.sql`.
