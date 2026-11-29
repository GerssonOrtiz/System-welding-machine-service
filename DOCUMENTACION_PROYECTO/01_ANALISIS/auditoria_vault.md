# Auditoría Integral del Vault — SYNAPSE v2.6.1

> **Fuente:** `vault_context/` (39 archivos `.md`, lectura íntegra sin alteración de originales).  
> **Clasificación de rigor:** cada hallazgo indica si está **Confirmado documentalmente**, **Inferido**, **Pendiente de validar** o **Contradictorio**.  
> **Verificación de código:** 2026-11-29 (27 migraciones, 39 API Routes, 13 rutas `(dashboard)`, 33 componentes).

## 1. Resumen Ejecutivo de la Auditoría

El Vault documenta **SYNAPSE v2.6.1**, una plataforma web operativa para la gestión integral de un taller de mantenimiento y reparación de máquinas de soldar (con referencia implícita al dominio `@cabelab.local` en `user_profiles.md`).

La documentación del Vault está estructurada en torno a un nodo raíz (`vault_context/00_Index/MOC.md`) y 6 dimensiones principales:
1. **Arquitectura del Sistema** (`Arquitectura/`)
2. **Dominio y Reglas de Negocio** (`Dominio/`)
3. **Capa de API** (`API/`)
4. **Componentes UI** (`Componentes/`)
5. **Base de Datos** (`Database/`)
6. **Infraestructura y Clientes** (`Infraestructura/`)

## 2. Subsistemas, Módulos, Tecnologías y Actores Identificados

### 2.1 Tecnologías (Confirmado documentalmente)
- **Framework Web / Edge:** Next.js 16 con App Router y Edge Proxy (`proxy.ts`) — *ref: `Arquitectura del Sistema.md`, `Edge Proxy.md`*.
- **Base de Datos y Auth:** Supabase (PostgreSQL, Row Level Security, Triggers, Supabase Auth SSR, Supabase Realtime WebSockets) — *ref: `Base de Datos.md`, `Supabase Clients.md`, `Hooks Reactivos.md`*.
- **Frontend / Estado / Estilos:** React (`hooks/`), SWR (revalidación de caché), Tailwind CSS (`Cyber Glassmorphism`), `qrcode.react` (generación QR) — *ref: `Concurrencia Optimista (OCC).md`, `Cyber Glassmorphism.md`, `EquipmentDetail.md`*.
- **Validación y Documentos:** Zod **4.4.3** en `create`, `update-status`, `force-status`, `update-quote-status` y administración de usuarios; la importación masiva `.xlsx` usa `xlsx` **0.18.5** con validación imperativa, no Zod — *ref: `API Equipment.md`*; enlaces PDF en Google Drive — *ref: `API Public.md`, `Public QR Document.md`*.
- **Mensajería Transaccional:** Resend API (`lib/mail/mailer.ts`) con hilos RFC 2822 — *ref: `Mailer Service.md`, `Hilos de Correo RFC 2822.md`*.

### 2.2 Actores y Roles RBAC (`user_role_enum` — Confirmado documentalmente)
Ref: `Dominio y Reglas de Negocio.md`, `user_profiles.md`, `Edge Proxy.md`:
1. `superadmin`: Control total, override forzado (`force-status`), administración de workflow (`/admin/*`), usuarios y técnicos.
2. `admin`: Dashboard, métricas, gestión de equipos, calendario de días inhábiles y auditoría.
3. `operaciones`: Taller mecánico, diagnósticos ODP, ejecución física, marcado de servicios (`toggle-service`), informes técnicos.
4. `recepcion`: Ingreso individual/lote, búsqueda por FR/serie, rectificación inicial, entrega final al cliente.
5. `almacen`: Recepción, despacho (`deliver-parts`) y devolución/rebote (`return-parts`) de repuestos físicos.
6. `visualizador`: Consulta de solo lectura (Pizarra, estadísticas, auditoría de modelos).
7. **Actor Externo (Sin sesión):** Clientes y supervisores en campo que escanean códigos QR hacia `/doc/[serial]` y `/doc/fr/[fr]` — *ref: `Public QR Document.md`, `API Public.md`*.

### 2.3 Procesos y Reglas de Negocio Clave (Confirmado documentalmente)
- **Workflow de Taller (`current_status_id`):** Máquina de estados de 7 etapas canónicas: `En espera de diagnóstico` → `En diagnóstico` → `Pendiente de aprobación` → `Aprobado` → `En mantenimiento` → `Servicio culminado` (unificado en migración 024) → `Entregado` (terminal).
- **Logística de Repuestos Desacoplada (`parts_status`):** Ciclo paralelo (`SIN_REPUESTOS` ↔ `PARCIAL` ↔ `COMPLETO`) introducido en migración 019. No bloquea el avance del taller y discrimina repuestos físicos (`tipo !== 'SERVICIO'`) de servicios de mano de obra (`tipo === 'SERVICIO'`).
- **Control de Concurrencia Optimista (OCC):** `update-status` valida `expected_status_id` y devuelve `409 Conflict` ante colisiones TOCTOU.
- **Trazabilidad Inmutable:** `status_history` (por trigger SQL) y `parts_deliveries` (columna JSONB de `equipment_records`, con historial append-only gestionado por la API) prohíben edición/eliminación desde la interfaz.
- **Hilos de Correo RFC 2822:** Agrupación de lotes (`batch_id`) en un solo correo inicial y respuestas encadenadas (`In-Reply-To`, `References`) con tolerancia a fallos (sin rollback en BD si Resend falla).
- **Expediente DNA y QR Público:** Trazabilidad histórica por `serial_number` y consulta pública por `serial` o `fr_number`.
- **Motor Predictivo y NLP:** Cálculo de percentiles `p20`/`p80` por modelo, lead time descontando fines de semana y `non_business_days`, y categorización NLP sobre `status_history.notes`.

## 3. Decisiones Técnicas (ADR) Documentadas

| Decisión | Fuente | Clasificación |
|---|---|---|
| Autenticación **Server-First** en `app/(dashboard)/layout.tsx` con `getUser()` en lugar de `getSession()` en cliente | `Server-First Auth.md` | Confirmado documentalmente |
| **Edge Proxy (`proxy.ts`)** devolviendo 401 JSON en `/api/*` para evitar redirecciones 307 HTML | `Edge Proxy.md` | Confirmado documentalmente |
| **Desacoplamiento total** entre estado de taller y logística de repuestos (Migración 019) | `Logistica de Repuestos.md`, `Historial de Migraciones.md` | Confirmado documentalmente |
| **OCC** con `expected_status_id` en lugar de bloqueos pesimistas | `Concurrencia Optimista (OCC).md` | Confirmado documentalmente |
| **Resiliencia de correo**: no hacer rollback de BD si falla Resend | `Hilos de Correo RFC 2822.md`, `Mailer Service.md` | Confirmado documentalmente |
| **Dropdowns y modales 100% sólidos** (`#0E1424`) dentro del sistema Cyber Glassmorphism por contraste WCAG AA | `Cyber Glassmorphism.md` | Confirmado documentalmente |
| **Service Role controlado** | `/api/public/*` usa `createAdminClient()` solo con `.select()`; también se usa en `/api/users/*` y `force-status` tras validar superadmin | `API Public.md` | Confirmado documentalmente + verificado en código |
| **Unificación de estado terminal técnico** a `Servicio culminado` (Migración 024) | `workflow_states.md`, `Workflow de Taller.md` | Confirmado documentalmente |

## 4. Elementos Pendientes de Validar / Inferidos / Contradictorios

- **Contradictorio / Desactualizado:** El repositorio contiene migraciones `026_performance_indexes.sql` y `027_quote_status_parallel.sql` que no figuran en `Historial de Migraciones.md` (cierra en 025).
- **Contradictorio / Incompleto:** `UserManager.tsx` es citado en `API Users & Auth.md` pero omitido en `Componentes/Admin Managers.md`.
- **Pendiente de validar:** Contenido de los 3 archivos de 0 bytes (`Capa de API (Endpoints).md`, `qrcode.react.md`, `app/(dashboard)/equipos.md`).
- **Resuelto en código:** las tablas `technicians`, `catalog_brands`, `catalog_models`, `parts_catalog`, `part_compatibilities` y la vista `equipment_with_status` existen en las migraciones y están documentadas en `04_DOCUMENTACION_TECNICA/documentacion_tecnica.md` (§09).
- **Contradictorio:** el vault describe `parts_deliveries` como tabla; en el código es una columna JSONB de `equipment_records` (Migración 019).
- **Inferido:** Que el cliente u organización operadora se identifica internamente con `@cabelab.local` (inferido del mapeo de usuario descrito en `user_profiles.md`) y que el alojamiento de informes PDF se realiza en Google Drive (mencionado en `API Public.md` y `Public QR Document.md`).
