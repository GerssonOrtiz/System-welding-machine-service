# Inconsistencias, Brechas y Enlaces Rotos del Vault

> Hallazgos detectados al contrastar los 39 archivos de `vault_context/` entre sí y contra la estructura visible del repositorio.  
> **Revisión de código:** 2026-11-29 — se verificaron 27 migraciones (`001`–`027`), 39 API Routes, 17 páginas y 33 componentes.

## 1. Archivos Vacíos (0 bytes)

| Archivo | Referenciado desde | Clasificación | Impacto |
|---|---|---|---|
| `vault_context/Capa de API (Endpoints).md` | `MOC.md` (sección 3) | Incompleto / Pendiente de validar | El nodo índice de la capa API existe en disco pero no contiene texto. |
| `vault_context/qrcode.react.md` | `EquipmentDetail.md`, `Public QR Document.md` | Incompleto / Pendiente de validar | Nodo de librería externa creado vacío; no documenta versión ni parámetros del QR. |
| `vault_context/app/(dashboard)/equipos.md` | `Public QR Document.md` | Incompleto / Pendiente de validar | Vista del listado maestro de equipos sin documentación en el Vault. |

## 2. Información Desactualizada frente al Repositorio

| Tema | Evidencia en Vault | Evidencia en Repositorio | Clasificación |
|---|---|---|---|
| **Migraciones SQL 026 y 027** | `MOC.md` y `Historial de Migraciones.md` indican catálogo hasta la migración `025`. | En `supabase/migrations/` existen `026_performance_indexes.sql` (índices por FR/serie/estado/OCC) y `027_quote_status_parallel.sql` (columna `quote_status` y actualización de `equipment_with_status`). | **Actualizado en `DOCUMENTACION_PROYECTO/` (Pendiente en Vault)** |
| **Pruebas de carga (K6)** | No se mencionan en ninguna nota del Vault. | Existe `DOC_PERFORMANCE_LOAD_TEST_K6.md` en la raíz del proyecto. | Incompleto |
| **Validación en `import/route.ts`** | `API Equipment.md` indica carga masiva Excel con validación Zod. | `app/api/equipment/import/route.ts` parsea con `xlsx` y valida imperativamente sin esquemas Zod (Zod sí se usa en `create`, `update-status`, `force-status` y `update-quote-status`). | **Contradictorio (Verificado en código)** |
| **Rutas de `app/(dashboard)/`** | El Vault solo detalla `pizarra`, `equipos` (vacío), `dna` y `admin`. | Existen 13 rutas reales: `dashboard`, `pizarra`, `equipos`, `taller`, `historial`, `buscar`, `estadisticas`, `auditoria-modelos`, `dna`, `perfil`, `admin/usuarios`, `admin/workflow`, `admin/catalog`. | **Desactualizado en Vault / Actualizado en Docs** |

## 3. Omisiones o Discrepancias Internas entre Notas del Vault

| Discrepancia | Notas involucradas | Clasificación | Detalle |
|---|---|---|---|
| **`UserManager.tsx` omitido en `Admin Managers.md`** | `MOC.md`, `API Users & Auth.md`, `Componentes/Admin Managers.md` | **Resuelto en código** | Se verificó que `components/admin/UserManager.tsx` **no existe**; la gestión de usuarios está implementada directamente en `app/(dashboard)/admin/usuarios/page.tsx`. |
| **Tablas y vistas sin ficha en `Database/`** | `Historial de Migraciones.md`, `API Users & Auth.md`, `Admin Managers.md` | Incompleto (cubierto en docs) | Se usan `technicians`, `catalog_brands`, `catalog_models`, `parts_catalog`, `part_compatibilities` y la vista `equipment_with_status`, pero no tienen archivos `.md` dedicados en `vault_context/Database/`. Están documentadas en `04_DOCUMENTACION_TECNICA/documentacion_tecnica.md` §09. |
| **`parts_deliveries`: tabla vs columna** | `Database/parts_deliveries.md`, `Logistica de Repuestos.md` | **Contradictorio (Verificado en código)** | El vault la describe como tabla independiente; en `019_service_and_parts_status_separation.sql` es una **columna JSONB** de `equipment_records`. |
| **Mailer Service: 4 funciones vs 11 métodos** | `Infraestructura/Mailer Service.md` | **Desactualizado en Vault / Actualizado en Docs** | `lib/mail/mailer.ts` expone 11 métodos (`sendBatchEquipmentEntry`, `sendEquipmentEntry`, `sendInformeODP`, `sendAprobacionVentas`, `sendReboteRepuestos`, `sendEntregaLogistica`, `sendSolicitudRepuestos`, `sendCulminadoODP`, `sendCoordinacionCliente`, `sendRectificacionIngreso`, `sendStatusChange`). El vault solo describe 4. |
| **`workflow_states`: 9 registros vs 7 canónicos** | `Database/workflow_states.md` | **Aclarado** | La migración `006_seed_workflow.sql` siembra 9 estados; `Coordinación con el cliente`, `En espera de repuesto` y `En espera de repuesto adicional` son legacy de compatibilidad. La cadena operativa canónica es de 7 estados y `Servicio culminado` se consolida en `022`/`024`. |
| **Nomenclatura legacy vs canónica de estado final de taller** | `Historial de Migraciones.md` (022 vs 024), `Workflow de Taller.md`, `workflow_states.md` | Confirmado documentalmente (resuelto en 024) | La migración 022 usó `Listo para entrega`, mientras la migración 024 unificó el nombre canónico en `Servicio culminado` manteniendo compatibilidad retroactiva. |

## 3.1 Correcciones Aplicadas en `DOCUMENTACION_PROYECTO/`

| Documento | Corrección |
|---|---|
| `04_DOCUMENTACION_TECNICA/documentacion_tecnica.md` | Versiones exactas del stack, métodos reales del mailer, alcance real de `createAdminClient()`, ubicaciones de componentes, campos de `equipment_records`, tablas faltantes y aclaración de estados. |
| `00_INDICE/README.md` y `MAPA_GENERAL.md` | Conteos verificados y corrección de `parts_deliveries` como columna JSONB. |
| `03_FLUJOS/flujo_recepcion.md` | Flujo de ingreso/lote, rectificación, `quote_status` y entrega final verificados en código. |
| `07_PORTAL_INTERACTIVO/index.html` | Rutas de API públicas, nombres de módulos y estados `parts_status` corregidos. |

## 4. Wikilinks sin Nota Destino (`[[...]]` Huérfanos)

Los siguientes enlaces internos aparecen en el Vault pero no corresponden a ningún archivo `.md` existente:

- **Componentes / Vistas:** `[[Componentes UI]]` (`MOC.md`), `[[StatusChangeModal]]` (`API Equipment`, `API Workflow`, `OCC`, `Modales`, `PizarraCard`, `Workflow de Taller`, `workflow_transitions`), `[[DashboardShell]]`, `[[Navbar]]`, `[[Sidebar]]` (`Server-First Auth`), `[[app/doc/[serial]]]` (`Edge Proxy`).
- **Submodales referenciados como notas independientes** (documentados dentro de `Modales de Workflow.md`): `[[ModalEntregaRepuestos]]`, `[[ModalDevolucionRepuestos]]`, `[[ModalEntregaLogistica]]`.
- **Subcomponentes analíticos referenciados como notas** (documentados dentro de `AuditoriaModelos.md`): `[[StageGanttTimeline]]`, `[[DeliveryForecastCalculator]]`.
- **Librerías / Infraestructura externa / Archivos TS:** `[[Next.js App Router]]`, `[[Supabase PostgreSQL]]`, `[[Supabase Realtime]]`, `[[Supabase Auth SSR]]`, `[[SWR]]`, `[[Tailwind CSS]]`, `[[Resend API]]`, `[[lib/api/auth.ts]]`, `[[lib/supabase/middleware.ts]]`, `[[lib/mail/mailer.ts]]`, `[[types/user.ts]]`, `[[app/api/equipment/create]]`.

## 5. Vacíos de Información para Fases Posteriores (No Inventar)

Para completar las Fases 4 y 5 sin inventar datos, el Vault **no** contiene información sobre:
1. Métricas cuantitativas de negocio (ahorros, ROI, tiempos actuales antes/después, volumen mensual real de máquinas).
2. Acuerdos de nivel de servicio (SLA), RPO/RTO de respaldos, o límites contratados de Supabase/Resend.
3. Costos de infraestructura, licenciamiento o presupuesto del proyecto.
4. Plan comercial de despliegue, capacitación y soporte post-entrega.
