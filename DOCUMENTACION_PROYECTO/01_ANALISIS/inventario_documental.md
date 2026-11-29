# Inventario Documental del Vault (`vault_context/`)

> Auditoría realizada sin modificar ni eliminar ningún archivo original del Vault.  
> Total de archivos Markdown inventariados: **39** (36 con contenido, 3 vacíos de 0 bytes).  
> **Nota:** el inventario refleja el contenido del vault; las divergencias con el código se resuelven en `inconsistencias.md` y `04_DOCUMENTACION_TECNICA/`.

## 1. Índice Raíz y Archivos en Raíz del Vault

| Archivo | Tamaño | Estado | Descripción breve |
|---|---:|---|---|
| `vault_context/00_Index/MOC.md` | 2,898 B | Confirmado documentalmente | Nodo raíz (*Map of Content*) de **SYNAPSE v2.6.1**; organiza 6 dimensiones del sistema. |
| `vault_context/Capa de API (Endpoints).md` | 0 B | Incompleto (Vacío) | Nota destino del enlace `[[Capa de API (Endpoints)]]` en `MOC.md`, sin contenido. |
| `vault_context/qrcode.react.md` | 0 B | Incompleto (Vacío) | Nota destino del enlace `[[qrcode.react]]` en `EquipmentDetail.md` y `Public QR Document.md`. |
| `vault_context/app/(dashboard)/equipos.md` | 0 B | Incompleto (Vacío) | Nota destino del enlace `[[app/(dashboard)/equipos]]` en `Public QR Document.md`. |

## 2. Dimensión `API/` (6 archivos)

| Archivo | Tamaño | Estado | Contenido principal |
|---|---:|---|---|
| `vault_context/API/API Equipment.md` | 1,643 B | Confirmado documentalmente | 9 endpoints de órdenes de trabajo, creación unitaria/lote, OCC, override, import/export Excel, búsqueda y DNA. |
| `vault_context/API/API Parts & Logistics.md` | 1,370 B | Confirmado documentalmente | 3 endpoints: `deliver-parts`, `return-parts` y `toggle-service`. |
| `vault_context/API/API Public.md` | 1,132 B | Confirmado documentalmente | 2 endpoints públicos de solo lectura (`/api/public/equipment/serial/[serial]` y `fr/[fr]`) con CORS abierto. |
| `vault_context/API/API Stats & Predictivo.md` | 1,141 B | Confirmado documentalmente | KPIs globales, analítica por modelo (p20/p80, lead time, NLP) y CRUD `/api/calendar/holidays`. |
| `vault_context/API/API Users & Auth.md` | 1,354 B | Confirmado documentalmente | Gestión de usuarios (`/api/users/*`), aprobación, bloqueo, roles y CRUD `/api/admin/technicians`. |
| `vault_context/API/API Workflow.md` | 956 B | Confirmado documentalmente | CRUD de estados (`/api/workflow/states`) y matriz de transiciones (`/api/workflow/transitions`). |

## 3. Dimensión `Arquitectura/` (6 archivos)

| Archivo | Tamaño | Estado | Contenido principal |
|---|---:|---|---|
| `vault_context/Arquitectura/Arquitectura del Sistema.md` | 1,211 B | Confirmado documentalmente | Principios ADR: Server-First, Desacoplamiento Operativo, Integridad Transaccional (OCC), Trazabilidad Inmutable. |
| `vault_context/Arquitectura/Concurrencia Optimista (OCC).md` | 1,064 B | Confirmado documentalmente | Validación con `expected_status_id`, UPDATE condicional y respuesta `409 Conflict` + SWR. |
| `vault_context/Arquitectura/Cyber Glassmorphism.md` | 1,052 B | Confirmado documentalmente | Tokens oscuros (`#050811`, `#090D1A`, `#0E1424`), acentos (`#00D2FF`, `#38BDF8`, `#6366F1`), contraste WCAG AA y dropdowns sólidos. |
| `vault_context/Arquitectura/Edge Proxy.md` | 1,101 B | Confirmado documentalmente | Interceptor `proxy.ts` en Next.js 16: exenciones públicas, 401 JSON en `/api/*`, propagación de cookies, RBAC y barrera `/admin/*`. |
| `vault_context/Arquitectura/Hilos de Correo RFC 2822.md` | 1,263 B | Confirmado documentalmente | Ingresos en lote (`batch_id`), `email_thread_id`, `In-Reply-To`/`References`, asunto base invariado y tolerancia a fallos. |
| `vault_context/Arquitectura/Server-First Auth.md` | 974 B | Confirmado documentalmente | Verificación de sesión en `app/(dashboard)/layout.tsx` con `getUser()` e inyección en `<UserProvider>`. |

## 4. Dimensión `Componentes/` (6 archivos)

| Archivo | Tamaño | Estado | Contenido principal |
|---|---:|---|---|
| `vault_context/Componentes/Admin Managers.md` | 1,030 B | Confirmado documentalmente | `BrandModelManager.tsx`, `HolidayCalendarManager.tsx`, `PartManager.tsx`, `TechnicianManager.tsx`. |
| `vault_context/Componentes/AuditoriaModelos.md` | 1,131 B | Confirmado documentalmente | Consola predictiva con 5 subcomponentes (`ModelSelectorHeader`, `ModelKpiCards`, `StageGanttTimeline`, `DeliveryForecastCalculator`, `DelayFactorsAudit`). |
| `vault_context/Componentes/EquipmentDetail.md` | 1,115 B | Confirmado documentalmente | Expediente central: ficha técnica, URLs PDF/VRD, `toggle-service`, historial, modales y QR. |
| `vault_context/Componentes/Modales de Workflow.md` | 1,463 B | Confirmado documentalmente | Catálogo de 7 sub-modales transaccionales en `components/equipment/modals/`. |
| `vault_context/Componentes/PizarraBoard.md` | 960 B | Confirmado documentalmente | Tablero Kanban en `app/(dashboard)/pizarra/page.tsx` con WebSockets y filtros reactivos. |
| `vault_context/Componentes/PizarraCard.md` | 902 B | Confirmado documentalmente | Tarjeta operativa: FR, insignia VIP (0-3 estrellas), badge de repuestos, indicador de atraso y acciones rápidas. |

## 5. Dimensión `Database/` (9 archivos)

| Archivo | Tamaño | Estado | Contenido principal |
|---|---:|---|---|
| `vault_context/Database/Base de Datos.md` | 895 B | Confirmado documentalmente | Índice de arquitectura relacional PostgreSQL en Supabase, RLS y triggers. |
| `vault_context/Database/equipment_records.md` | 1,132 B | Confirmado documentalmente | Tabla nuclear: identidad, timestamps de ciclo, URLs de informes, `parts_status`, `approved_parts`, `email_thread_*`, `batch_id`. |
| `vault_context/Database/Historial de Migraciones.md` | 3,240 B | Confirmado documentalmente (parcialmente desactualizado) | Catálogo de migraciones SQL `001` a `025`. *(Nota: en `supabase/migrations/` existen además `026` y `027`)*. |
| `vault_context/Database/non_business_days.md` | 856 B | Confirmado documentalmente | Feriados y días inhábiles usados por el motor predictivo. |
| `vault_context/Database/parts_deliveries.md` | 923 B | Confirmado documentalmente (contradicho por código) | El vault lo describe como log inmutable (`append-only`) de eventos `ENTREGA` y `DEVOLUCION`; en el código es una **columna JSONB** de `equipment_records` (Migración 019). |
| `vault_context/Database/status_history.md` | 1,152 B | Confirmado documentalmente | Log inmutable disparado por trigger; `is_override`, `notes` (fuente NLP) y endurecimiento RLS (migración 025). |
| `vault_context/Database/user_profiles.md` | 872 B | Confirmado documentalmente | Perfiles RBAC vinculados a `auth.users` con 6 roles (`user_role_enum`), `is_active`, `is_superadmin`. |
| `vault_context/Database/workflow_states.md` | 1,000 B | Confirmado documentalmente | Estados del taller y unificación canónica en `Servicio culminado` (migración 024). |
| `vault_context/Database/workflow_transitions.md` | 919 B | Confirmado documentalmente | Matriz dirigida `from_state_id` -> `to_state_id` y `allowed_roles[]`. |

## 6. Dimensión `Dominio/` (5 archivos)

| Archivo | Tamaño | Estado | Contenido principal |
|---|---:|---|---|
| `vault_context/Dominio/Dominio y Reglas de Negocio.md` | 1,055 B | Confirmado documentalmente | 4 dimensiones de negocio y definición de los 6 roles operativos. |
| `vault_context/Dominio/Expediente DNA.md` | 911 B | Confirmado documentalmente | Historial clínico acumulado por `serial_number` (`app/(dashboard)/dna/page.tsx`). |
| `vault_context/Dominio/Logistica de Repuestos.md` | 1,694 B | Confirmado documentalmente | Máquina paralela de `parts_status` (`SIN_REPUESTOS`, `PARCIAL`, `COMPLETO`) y discriminación repuestos vs servicios. |
| `vault_context/Dominio/Public QR Document.md` | 1,271 B | Confirmado documentalmente | Fichas públicas móviles `/doc/[serial]` y `/doc/fr/[fr]` sin sesión. |
| `vault_context/Dominio/Workflow de Taller.md` | 1,537 B | Confirmado documentalmente | Flujo canónico de 7 estados (`En espera de diagnóstico` -> `Entregado`), OCC y notificaciones en hilo. |

## 7. Dimensión `Infraestructura/` (3 archivos)

| Archivo | Tamaño | Estado | Contenido principal |
|---|---:|---|---|
| `vault_context/Infraestructura/Hooks Reactivos.md` | 1,157 B | Confirmado documentalmente | `useUser.tsx`, `useRealtimePizarra.ts`, `useEquipmentList.ts`, `usePageTitle.ts`. |
| `vault_context/Infraestructura/Mailer Service.md` | 1,269 B | Confirmado documentalmente (parcial) | `lib/mail/mailer.ts` sobre Resend API. El vault describe 4 funciones; el código expone 11 métodos con tolerancia a fallos. |
| `vault_context/Infraestructura/Supabase Clients.md` | 1,082 B | Confirmado documentalmente | `server.ts` (`createServerClient`, `createAdminClient`), `client.ts` y `middleware.ts` (`updateSession`). |
