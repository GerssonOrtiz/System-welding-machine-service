# Documentación Técnica — SYNAPSE v2.6.1

> **Clasificación del contenido:** Cada afirmación indica si está **[Confirmado]**, **[Inferido]**, **[Pendiente de validar]** o **[Contradictorio]** según el Vault auditado.  
> **Fuente:** `vault_context/` (36 archivos con contenido). No se inventa ninguna especificación.  
> **No reemplaza** los archivos originales del vault; los referencia y sintetiza.

---

## 01. Visión General del Sistema

**SYNAPSE v2.6.1** es una plataforma web interna para la gestión integral de un taller de mantenimiento y reparación de máquinas de soldar. Cubre el ciclo completo desde el ingreso del equipo hasta su entrega al cliente, con trazabilidad inmutable, comunicación por correo transaccional y visibilidad pública vía código QR. **[Confirmado — `Arquitectura del Sistema.md`]**

### Principios de Diseño

| Principio | Descripción |
|-----------|-------------|
| **Server-First** | La verificación de identidad ocurre en servidor antes de hidratar el cliente |
| **Desacoplamiento Operativo** | El avance técnico de taller nunca es bloqueado por logística de materiales |
| **Integridad Transaccional** | Concurrencia optimista (OCC) contra colisiones en tiempo real |
| **Trazabilidad Inmutable** | Cada transición persiste en `status_history` y se notifica por correo RFC 2822 |

---

## 02. Stack Tecnológico

> **Versiones verificadas en `package.json`** (revisión 2026-11-29).

### Frontend y Framework

| Tecnología | Versión | Rol |
|-----------|---------|-----|
| Next.js | `16.2.7` (App Router) | Framework web principal con SSR, RSC y Proxy/Middleware |
| React / React DOM | `19.2.4` | UI interactiva (Server Components + Client Components) |
| TypeScript | `^5` | Tipado estático |
| Tailwind CSS | `3.4.19` | Sistema de estilos (Cyber Glassmorphism) |
| SWR | `2.4.1` | Gestión de caché reactiva y revalidación automática |
| qrcode.react | `4.2.0` | Generación de códigos QR en componentes cliente |
| lucide-react | `1.18.0` | Iconografía de la interfaz |
| sonner | `2.0.7` | Notificaciones toast |
| Radix UI | Dialog `1.1.15`, Dropdown `2.1.16`, Select `2.2.6` | Primitivas accesibles para modales y menús |
| react-hook-form + @hookform/resolvers | `7.77.0` / `5.4.0` | Formularios y validación en cliente |
| clsx + tailwind-merge | `2.1.1` / `3.6.0` | Composición segura de clases Tailwind |

> [!NOTE]
> Next.js 16 introduce cambios breaking respecto a versiones anteriores. Ver `node_modules/next/dist/docs/` antes de modificar cualquier código del framework. **[Confirmado — AGENTS.md]**

### Backend e Infraestructura

| Tecnología | Versión | Rol |
|-----------|---------|-----|
| Supabase (PostgreSQL) | `@supabase/supabase-js 2.107.0` | Base de datos relacional con RLS, Triggers y Realtime WebSockets |
| Supabase Auth SSR | `@supabase/ssr 0.10.3` | Autenticación con cookies HTTP-only seguras |
| Resend API | `resend 6.12.4` | Correo transaccional con soporte RFC 2822 |
| Zod | `4.4.3` | Validación de creación, transiciones, usuarios y modales |
| xlsx | `0.18.5` | Importación y exportación de Excel `.xlsx` / CSV |

### Variables de Entorno Requeridas

| Variable | Uso |
|----------|-----|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave anónima (cliente y SSR con RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave service role (solo servidor; bypass de RLS controlado) |
| `RESEND_API_KEY` | Envío de correos transaccionales |
| `TZ` | Zona horaria del servidor (por defecto `America/Lima`) |

`lib/env.ts` centraliza la lectura y validación de estas variables. `.env.local` no debe versionarse.

### Clientes de Supabase (`lib/supabase/`) **[Confirmado — `Supabase Clients.md`]**

| Módulo | Contexto de Uso |
|--------|----------------|
| `server.ts` (`createServerClient`) | Server Components, API Routes — lee y sincroniza cookies HTTP-only |
| `server.ts` (`createAdminClient`) | `/api/public/*` (sólo `.select()`), `/api/users/*` y `force-status`; siempre después de verificar superadmin |
| `client.ts` (`createClient`) | Componentes cliente; gestiona canal WebSocket Realtime |
| `middleware.ts` (`updateSession`) | Proxy/Middleware; valida expiración y refresca tokens perimetralmente |

### Módulos Transversales (`lib/`) **[Confirmado en código fuente]**

| Módulo | Responsabilidad |
|--------|-----------------|
| `lib/api/auth.ts` | `requireAuth()` y `requireSuperadmin()` para API Routes |
| `lib/workflow/engine.ts` | `WorkflowEngine`: valida transiciones y calcula estados siguientes por rol |
| `lib/mail/mailer.ts` | Cliente Resend y plantillas de correo RFC 2822 |
| `lib/stats/model-forecast.ts` | Percentiles, días hábiles, clasificación NLP y estadística por modelo |
| `lib/validations/equipment.schema.ts` | Esquemas Zod de equipos, transiciones y modales |
| `lib/validations/user.schema.ts` | Esquemas Zod de login, registro y administración de usuarios |
| `lib/env.ts` | Validación temprana de variables de entorno |
| `lib/supabase/client.ts` | Cliente de navegador con `NEXT_PUBLIC_SUPABASE_ANON_KEY` |

---

## 03. Arquitectura de la Aplicación

### Estructura de Rutas (App Router de Next.js 16)

```
app/
├── (auth)/login/         ← Pantalla de autenticación (exenta del proxy)
├── (dashboard)/          ← Grupo de rutas protegido (layout.tsx con Server-First Auth)
│   ├── layout.tsx        ← Verifica getUser() en servidor; pasa perfil a <UserProvider>
│   ├── dashboard/        ← Métricas globales y listado histórico (admin, superadmin)
│   ├── pizarra/          ← Tablero Kanban en tiempo real
│   ├── equipos/          ← Bandeja operativa e ingreso de equipos (individual/lote)
│   ├── taller/           ← Centro de servicios por columnas operativas
│   ├── historial/        ← Historial general de equipos
│   ├── buscar/           ← Búsqueda rápida por FR, serie, cliente, marca o modelo
│   ├── estadisticas/     ← KPIs y métricas visuales
│   ├── auditoria-modelos/← Pronóstico, percentiles p20/p80 y auditoría NLP por modelo
│   ├── dna/              ← Expediente histórico por número de serie
│   ├── perfil/           ← Perfil de usuario
│   └── admin/            ← Panel superadmin: usuarios/, workflow/, catalog/
├── doc/
│   ├── [serial]/         ← Ficha pública QR por número de serie
│   └── fr/[fr]/          ← Ficha pública QR por número FR
└── api/
    ├── equipment/        ← CRUD de órdenes, transiciones OCC, cotizaciones, exportación
    ├── clients/          ← Catálogo único de clientes históricos
    ├── catalog/          ← Marcas (brands) y modelos (models)
    ├── parts/            ← Logística de repuestos (integrado bajo equipment/[id]/)
    ├── stats/            ← KPIs y motor predictivo
    ├── users/            ← Gestión de identidad (superadmin)
    ├── admin/            ← Gestión de técnicos
    ├── workflow/         ← Configuración de estados y transiciones
    ├── calendar/         ← Días inhábiles
    └── public/           ← Endpoints abiertos para QR (sin sesión)
```

### Edge Proxy (`proxy.ts`) **[Confirmado — `Edge Proxy.md`]**

El proxy corre en el Edge de Next.js 16 e intercepta toda petición antes de llegar a las rutas:

- **Exenciones sin sesión:** `/login`, `/doc/*`, `/api/public/*`
- **Protección API:** Devuelve `HTTP 401 JSON` (no 307 HTML) a `/api/*` sin sesión
- **Propagación de cookies:** Refresca tokens con `updateSession()` de `middleware.ts`
- **Control de estado:** Bloquea `is_active = false` → redirige a `/login?error=no-aprobado`
- **Enrutamiento por rol:** Redirige `/` al `ROLE_HOME_ROUTE` del rol activo
- **Barrera de superadmin:** Exige `is_superadmin = true` en `/admin/*`

---

## 04. Autenticación y Autorización

### Server-First Auth **[Confirmado — `Server-First Auth.md`]**

```
app/(dashboard)/layout.tsx
  └─ createServerClient()          ← lib/supabase/server.ts
       └─ getUser()                ← Valida firma criptográfica en servidor
            └─ user_profiles       ← Perfil RBAC del usuario
                 └─ <UserProvider> ← Pasa datos pre-resueltos al cliente
```

**Por qué `getUser()` y no `getSession()`:**  
`getSession()` en cliente no valida la firma criptográfica en el servidor; `getUser()` valida el JWT completo server-side, eliminando parpadeos de carga y elevando la seguridad.

### Roles RBAC (`user_role_enum`) **[Confirmado — `Dominio y Reglas de Negocio.md`]**

| Rol | Acceso |
|-----|--------|
| `superadmin` | Control total; override forzado (`force-status`); gestión de usuarios y workflow |
| `admin` | Dashboard, métricas, equipos, calendario, auditoría de modelos |
| `operaciones` | Taller: diagnósticos ODP, transiciones, informes técnicos, toggle-service |
| `recepcion` | Ingreso individual/lote, búsqueda FR/serie, rectificación inicial, entrega final |
| `almacen` | Recepción, despacho (`deliver-parts`) y devolución (`return-parts`) de repuestos |
| `visualizador` | Solo lectura (Pizarra, estadísticas, auditoría) |
| **Externo (sin sesión)** | Escaneo de QR en `/doc/[serial]` y `/doc/fr/[fr]` |

### Helpers de Autorización en API

- `requireAuth()` — Valida sesión con `getUser()`, carga `user_profiles` y rechaza cuentas inactivas (`401`/`404`/`403`)
- `requireSuperadmin()` — Exige `role === 'superadmin'` **y** `is_superadmin = true`; retorna `403` si falla
- `createAdminClient()` — Bypass de RLS con service role. Se usa en `/api/public/*` (solo lectura), `/api/users/*` y `/api/equipment/[id]/force-status`, siempre después de validar permisos. **[Confirmado en código fuente]**

---

## 05. Workflow de Taller

### Máquina de Estados (`current_status_id`) **[Confirmado — `Workflow de Taller.md`, `workflow_states.md`]**

```mermaid
stateDiagram-v2
    direction TB
    [*] --> EsperaDiagnostico : Ingreso (recepcion / admin)

    EsperaDiagnostico : En espera de diagnóstico (01)
    EnDiagnostico : En diagnóstico (02)
    PendienteAprobacion : Pendiente de aprobación (03)
    Aprobado : Aprobado (04)
    EnMantenimiento : En mantenimiento (05)
    ServicioCulminado : Servicio culminado (06)
    Entregado : Entregado (07)

    EsperaDiagnostico --> EnDiagnostico : inicia diagnóstico\n(operaciones)
    EnDiagnostico --> PendienteAprobacion : genera ODP / PDF
    PendienteAprobacion --> Aprobado : aprueba presupuesto\n(recepcion / admin)
    Aprobado --> EnMantenimiento : inicia trabajo en banco\n(operaciones)
    EnMantenimiento --> ServicioCulminado : informe final + VRD\n(operaciones)
    EnMantenimiento --> Entregado : bypass directo\n(Mig. 019)
    ServicioCulminado --> Entregado : entrega al cliente\n(recepcion / operaciones)
    Entregado --> [*]

    note right of Aprobado
        Dispara parts_status = SIN_REPUESTOS
        en paralelo (logística independiente)
    end note
    note right of ServicioCulminado
        Estado canónico (Mig. 024)
        Reemplaza "Listo para entrega"
    end note
```

> [!NOTE]
> La tabla `workflow_states` conserva **9 registros sembrados** en la migración 006 (`Coordinación con el cliente`, `En espera de repuesto` y `En espera de repuesto adicional` son estados legacy de compatibilidad). La **cadena canónica operativa es de 7 estados**, y `Servicio culminado` se incorpora en las migraciones 022/024. **[Confirmado en código fuente: `006_seed_workflow.sql`, `024_unify_servicio_culminado_state.sql`]**

**Transición directa (Migración 019):** `En mantenimiento` → `Entregado` (bypass al culminado en casos especiales). La migración 022 agregó el paso intermedio `Listo para entrega`, que la migración 024 renombró a `Servicio culminado`.

### Reglas de Transición

1. Toda transición valida `expected_status_id` (OCC — ver sección 06)
2. `allowed_roles[]` en `workflow_transitions` define quién puede ejecutar cada salto
3. Cada salto dispara trigger inmutable en `status_history`
4. Cada salto despacha reply RFC 2822 en el hilo de correo de la orden
5. `superadmin` puede usar `force-status` con `is_override = true`

---

## 06. Control de Concurrencia Optimista (OCC)

**[Confirmado — `Concurrencia Optimista (OCC).md`]**

### Problema Resuelto
En la `PizarraBoard` múltiples operadores pueden intentar cambiar el estado del mismo equipo simultáneamente (condición TOCTOU — Time Of Check to Time Of Use).

### Mecanismo

```
Cliente → POST /api/equipment/[id]/update-status
  Body: { newStatusId, expected_status_id }
  
Servidor:
  UPDATE equipment_records
    SET current_status_id = newStatusId
    WHERE id = :id
      AND current_status_id = :expectedStatusId  ← Validación atómica

  Si rows_affected = 0 → HTTP 409 Conflict
    → UI invoca revalidación SWR
    → No se corrompe status_history
  Si rows_affected = 1 → Éxito
    → Trigger actualiza status_history
    → Supabase Realtime notifica a todos los clientes
```

### Ventajas vs Bloqueos Pesimistas
- Sin contención de locks en base de datos
- Sin timeouts de transacción bajo carga concurrente
- El 409 es informativo; la UI se autorepara con la revalidación SWR

---

## 07. Logística de Repuestos (Paralela al Taller)

**[Confirmado — `Logistica de Repuestos.md`; introducido en Migración 019]**

### Estados (`parts_status` en `equipment_records`)

```
SIN_REPUESTOS
      ↓ (Almacén ejecuta deliver-parts)
   PARCIAL
      ↓ (Totalidad de piezas físicas entregadas)
  COMPLETO
      ↑
      └─ (Devolución / rebote — return-parts)
```

### Discriminación de Ítems Aprobados

| Tipo | Afecta `parts_status` | Gestionado por |
|------|----------------------|----------------|
| `tipo !== 'SERVICIO'` (repuesto físico) | ✅ Sí | Almacén (`deliver-parts`) |
| `tipo === 'SERVICIO'` (mano de obra) | ❌ No | Mecánico (`toggle-service`) |

### Principio de Desacoplamiento
El estado técnico del equipo (`current_status_id`) avanza **independientemente** de `parts_status`. Un equipo puede pasar a `En mantenimiento` aunque los repuestos aún no hayan llegado a almacén.

### Inmutabilidad
Cada entrega o devolución genera un evento no editable en `parts_deliveries` (append-only).

### 7.1 Flujo de Recepción y Cotizaciones Paralelas **[Confirmado en código fuente]**

El rol `recepcion` opera un ciclo completo documentado en detalle en [`03_FLUJOS/flujo_recepcion.md`](../03_FLUJOS/flujo_recepcion.md):

```mermaid
flowchart TD
    A["🧾 Ingreso Individual o en Lote\nEquipmentForm.tsx → POST /api/equipment/create\nquote_status = PENDIENTE\ncurrent_status = En espera de diagnóstico"] --> B

    B{"¿Datos correctos?"}
    B -- "Sí" --> C
    B -- "Rectificar\n(solo en estado inicial)" --> A

    C["📋 Seguimiento Paralelo de Cotización\nEquipmentDetail.tsx → POST .../update-quote-status\n⚡ No bloquea ni altera current_status_id"]

    C --> D1["PENDIENTE\n(valor por defecto)"]
    D1 --> D2["EN_COTIZACION\nCotizando / En Proceso"]
    D2 --> D3["COTIZACION_LISTA\nCotización Lista"]

    C --> E["⚙️ Flujo Técnico de Taller\nworkflow_states → current_status_id\n(avanza independiente de quote_status)"]

    D3 --> F
    E --> F

    F["✅ Aprobación de Presupuesto\nPendiente de aprobación → Aprobado\nRoles: recepcion / admin / superadmin"]

    F --> G["🔧 Reparación + Logística en paralelo\nEn mantenimiento (taller)\nparts_status (almacén)"]

    G --> H["🏁 Servicio culminado\n(estado canónico — Mig. 024)"]

    H --> I["📦 Entrega al Cliente\nServicio culminado → Entregado TERMINAL\nRoles: recepcion / operaciones / admin"]

    style A fill:#1a2744,stroke:#00D2FF,color:#e2e8f0
    style C fill:#1a2744,stroke:#38BDF8,color:#e2e8f0
    style D1 fill:#2d1f44,stroke:#6366F1,color:#e2e8f0
    style D2 fill:#2d2444,stroke:#6366F1,color:#e2e8f0
    style D3 fill:#1f3344,stroke:#00D2FF,color:#e2e8f0
    style E fill:#0f2a1a,stroke:#22c55e,color:#e2e8f0
    style F fill:#2a1f10,stroke:#f59e0b,color:#e2e8f0
    style G fill:#0f2a1a,stroke:#22c55e,color:#e2e8f0
    style H fill:#1a1f10,stroke:#84cc16,color:#e2e8f0
    style I fill:#1a0f10,stroke:#f43f5e,color:#e2e8f0
```

> [!NOTE]
> La cotización paralela (`quote_status`) corre en un carril independiente: `PENDIENTE → EN_COTIZACION → COTIZACION_LISTA`. Esta transición se registra en `status_history` para trazabilidad, pero **nunca bloquea** el avance del `current_status_id` en el flujo técnico de taller. **[Confirmado — Migración 027]**

1. **Ingreso individual o por lote** desde `/equipos` (`EquipmentForm.tsx` → `POST /api/equipment/create`): normaliza campos a mayúsculas, valida FRs únicos, auto-registra marcas/modelos y envía un único correo consolidado con `batch_id`.
2. **Rectificación inicial** (`PUT /api/equipment/[id]/update`): permitida a `recepcion` únicamente mientras el equipo permanece en `En espera de diagnóstico`.
3. **Cotización paralela (`quote_status`, Migración 027):** `PENDIENTE` → `EN_COTIZACION` → `COTIZACION_LISTA` vía `POST /api/equipment/[id]/update-quote-status` desde `EquipmentDetail.tsx`, registrando auditoría en `status_history` sin bloquear `current_status_id`.
4. **Aprobación y entrega final:** participa en `Pendiente de aprobación` → `Aprobado` y ejecuta `Servicio culminado` → `Entregado` al entregar el equipo al cliente.

---

## 08. API Endpoints

### 8.1 Equipment (`/api/equipment/`) **[Confirmado en código fuente]**

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/equipment` | Listado paginado con filtros dinámicos (`ROLE_RELEVANT_STATES` por rol) |
| DELETE | `/api/equipment` | Purga total de registros (`superadmin`, exige `confirm_purge=PURGE_ALL_EQUIPMENT`) |
| POST | `/api/equipment/create` | Ingreso individual o en lote (`batch_id`, correo consolidado, Zod) |
| GET | `/api/equipment/[id]/details` | Detalle completo (`equipment_with_status`), `status_history` y `next_states` |
| PUT | `/api/equipment/[id]/update` | Edición de cabecera (`recepcion` restringida al estado inicial) |
| DELETE | `/api/equipment/[id]/delete` | Eliminación individual (`admin`, `superadmin`) |
| POST | `/api/equipment/[id]/update-status` | Transición de workflow con OCC |
| POST | `/api/equipment/[id]/force-status` | Override forzado (sólo `superadmin`) |
| POST | `/api/equipment/[id]/update-quote-status` | Estado paralelo de cotización para Recepción (`PENDIENTE`, `EN_COTIZACION`, `COTIZACION_LISTA`) |
| GET | `/api/equipment/export` | Exportación `.xlsx` (por defecto) o `.csv` vía `?format=` |
| POST | `/api/equipment/import` | Carga masiva Excel vía `xlsx` con validación imperativa en servidor |
| GET | `/api/equipment/search` | Búsqueda por FR, serie, cliente, marca o modelo |
| GET | `/api/equipment/serial/[serial]` | Expediente DNA histórico por serie |

> [!NOTE]
> `POST /api/equipment/import` parsea el archivo con `xlsx` y valida de forma imperativa; **no usa Zod**, a diferencia de `create`, `update-status`, `force-status` y `update-quote-status`. **[Confirmado en código fuente]**

### 8.1b Catálogos y Clientes (`/api/clients`, `/api/catalog/`, `/api/workflow/`) **[Confirmado en código fuente]**

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/clients` | Listado único de clientes históricos desde `equipment_records` |
| GET | `/api/catalog/brands` | Marcas combinadas de `catalog_brands` e historial |
| GET | `/api/catalog/models` | Modelos filtrados por marca (`?brand=`) |
| GET/POST | `/api/workflow/states` | Listado y creación de estados (`PUT/DELETE` en `/states/[id]`) |
| GET/POST | `/api/workflow/transitions` | Listado y creación de transiciones (`PUT/DELETE` en `/transitions/[id]`) |

### 8.2 Parts & Logistics (`/api/equipment/[id]/`) **[Confirmado — `API Parts & Logistics.md`]**

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `.../deliver-parts` | Despacho de almacén; recalcula `parts_status` |
| POST | `.../return-parts` | Devolución de piezas; valida no exceder lo entregado |
| POST | `.../toggle-service` | Marca servicios de mano de obra (sin afectar `parts_status`) |

### 8.3 Public (sin sesión) **[Confirmado — `API Public.md`]**

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/public/equipment/serial/[serial]` | Ficha pública por serie (DNA + PDF) |
| GET | `/api/public/equipment/fr/[fr]` | Ficha pública por número FR |

> [!IMPORTANT]
> Los endpoints `/api/public/` usan `createAdminClient()` únicamente con cláusulas `.select()`. Ningún POST, PUT o DELETE está permitido bajo esta ruta. `createAdminClient()` también se usa en `/api/users/*` y en `force-status`, siempre después de validar superadmin. **[Confirmado en código fuente]**

### 8.4 Stats & Predictivo **[Confirmado — `API Stats & Predictivo.md`]**

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/stats` | KPIs globales: total en taller, atrasos, distribución por estado |
| GET | `/api/stats/models` | Resumen analítico por modelo: muestra, días promedio, % desviación |
| GET | `/api/stats/models/[model]` | Desglose avanzado: p20/p80 por fase, lead time hábil, NLP de retrasos |
| CRUD | `/api/calendar/holidays` | Gestión de días inhábiles (`non_business_days`) |

### 8.5 Users & Auth **[Confirmado — `API Users & Auth.md`]**

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/users/list` | Lista perfiles y correos |
| POST | `/api/users/create` | Crea usuario vía Supabase Admin API |
| POST | `/api/users/[id]/approve` | Activa cuenta (`is_active = true`) |
| POST | `/api/users/[id]/block` | Bloquea acceso (`is_active = false`) |
| POST | `/api/users/[id]/reset-password` | Resetea contraseña (prohibido en superadmin) |
| POST | `/api/users/[id]/update-role` | Modifica rol y flag `is_superadmin` |
| DELETE | `/api/users/[id]/delete` | Baja definitiva (cascada en Auth) |
| GET | `/api/users/technicians` | Lista mecánicos para selectores |
| CRUD | `/api/admin/technicians` | Catálogo maestro de técnicos |

---

## 09. Base de Datos

### Tablas Principales **[Confirmado en código fuente — `types/database.types.ts` y migraciones]**

| Tabla | Propósito |
|-------|-----------|
| `equipment_records` | Tabla nuclear: órdenes de trabajo, estados, URLs, hilos, logística |
| `workflow_states` | Definición de estados (9 sembrados en 006; cadena canónica de 7) |
| `workflow_transitions` | Matriz de transiciones válidas y `allowed_roles[]` |
| `status_history` | Log inmutable de auditoría (insert-only, trigger automático) |
| `user_profiles` | Perfiles RBAC vinculados a `auth.users` de Supabase |
| `non_business_days` | Feriados para cálculo de lead time en días hábiles |
| `technicians` | Catálogo maestro de mecánicos (`007_technicians.sql`) |
| `catalog_brands` | Catálogo de marcas (`010_parts_and_compatibility.sql`) |
| `catalog_models` | Catálogo de modelos por marca (`010`) |
| `parts_catalog` | Catálogo de repuestos (`010`) |
| `part_compatibilities` | Compatibilidad repuesto ↔ marca/modelo (`010`) |

**Vista:** `equipment_with_status` — JOIN de `equipment_records` con `workflow_states`; expone `status_name`, `status_color`, `is_terminal`, `days_elapsed`, `phase_1_days`/`phase_2_days`/`phase_3_days`, `assigned_technicians`, `quote_status` y los campos de la tabla base.

> [!IMPORTANT]
> **`parts_deliveries` no es una tabla independiente.** En el código es una **columna JSONB** de `equipment_records` (Migración 019), con historial append-only por convención de la API. El vault la describe como tabla; esta documentación prevalece sobre el vault en los puntos verificados en código. **[Confirmado en código fuente: `019_service_and_parts_status_separation.sql`, `deliver-parts/route.ts`]**

### Campos Clave de `equipment_records` **[Confirmado en código fuente]**

```
Identidad:   id (UUID), fr_number (único), report_number, serial_number, brand, model, client_name
Servicio:    service_type (GARANTIA_CABELAB | GARANTIA_ESAB | REVISION_GENERAL)
Estados:     current_status_id (FK → workflow_states), priority_level (0-3 VIP), is_priority
Cotización:  quote_status (PENDIENTE | EN_COTIZACION | COTIZACION_LISTA) — Migración 027
Timestamps:  date_in, start_diagnosis_at, end_diagnosis_at, pending_approval_at,
             approval_at, start_maintenance_at, end_maintenance_at, finalized_at, updated_at
Técnicos:    assigned_technician_ids (INTEGER[])
Documentos:  report_url, service_report_url, vrd_certificate_url (Google Drive)
Logística:   parts_status, approved_parts (JSONB), parts_deliveries (JSONB)
Hilos:       email_thread_id, email_thread_subject, email_cc (TEXT[]), batch_id (UUID)
```

### Row Level Security (RLS)

- Políticas iniciales establecidas en Migración 005
- Endurecimiento en Migración 023 (fix case-insensitive para catálogo)
- Endurecimiento en Migración 025 (`status_history` — solo `service_role` o superadmin puede insertar)

### Historial de Migraciones **[Confirmado en código fuente]**

El vault documenta 25 migraciones (001–025). En `supabase/migrations/` existen además:
- `026_performance_indexes.sql` — 4 índices de rendimiento (`fr_number`, `serial_number`, `current_status_id + date_in`, OCC).
- `027_quote_status_parallel.sql` — Columna `quote_status` (`PENDIENTE`, `EN_COTIZACION`, `COTIZACION_LISTA`) y actualización de `equipment_with_status`.

---

## 10. Hilos de Correo RFC 2822

**[Confirmado — `Hilos de Correo RFC 2822.md`, `Mailer Service.md`]**

### Flujo de Correspondencia

```
POST /api/equipment/create (lote N equipos)
  → batch_id generado
  → 1 único correo consolidado (mailer.sendBatchEquipmentEntry)
  → email_thread_id = <Message-ID normalizado>
  → email_thread_subject = "[Asunto Base]"
  
POST /api/equipment/[id]/update-status (cada transición)
  → mailer.sendInformeODP / sendAprobacionVentas / sendSolicitudRepuestos /
    sendCulminadoODP / sendCoordinacionCliente según el salto
  → Cabeceras: In-Reply-To + References
  → Asunto: "RE: [Asunto Base]"
  → Hilo continuo en Gmail / Outlook
```

### Funciones del Mailer Service (`lib/mail/mailer.ts`)

El módulo exporta el objeto `mailer`; todos los métodos capturan errores y devuelven `MailerResult` sin hacer rollback de la base de datos.

| Función | Disparador |
|---------|-----------|
| `sendBatchEquipmentEntry()` | Creación de orden individual o en lote (correo consolidado) |
| `sendEquipmentEntry()` | Alias compatible para un solo equipo |
| `sendInformeODP()` | Transición con informe de diagnóstico/ODP |
| `sendAprobacionVentas()` | Aprobación de presupuesto por Ventas |
| `sendSolicitudRepuestos()` | Solicitud de repuestos al Almacén |
| `sendEntregaLogistica()` | `deliver-parts` por Almacén |
| `sendReboteRepuestos()` | `return-parts` (devolución) |
| `sendCulminadoODP()` | Cierre técnico / Servicio culminado |
| `sendCoordinacionCliente()` | Coordinación con el cliente |
| `sendRectificacionIngreso()` | Rectificación de datos de ingreso |
| `sendStatusChange()` | Fallback genérico (override `force-status` u otras transiciones) |

### Tolerancia a Fallos
Si Resend falla: se captura el error, se emite log informativo, se retorna `{ success: true, warning: '...' }`. **La base de datos no hace rollback.** La continuidad operativa del taller siempre tiene prioridad sobre la notificación.

---

## 11. Sistema QR y Documentación Pública

**[Confirmado — `Public QR Document.md`, `API Public.md`]**

### Modos de Operación

| Modo | URL | Caso de Uso |
|------|-----|------------|
| Por Serie | `/doc/[serial]` | Equipos con placa de serie visible; muestra DNA histórico + PDF |
| Por FR | `/doc/fr/[fr]` | Equipos sin serie (N/S, S/N, N/A); sólo datos de la orden activa |

### Generación de Códigos
`qrcode.react` genera QR en `EquipmentDetail` apuntando al endpoint público correspondiente.

### Seguridad del Acceso Público
- CORS abierto (acceso desde cualquier navegador móvil)
- Exento en el Proxy (`/doc` y `/api/public`)
- `createAdminClient()` limitado a `.select()` — sin escritura posible en esta ruta

---

## 12. Componentes UI Clave

**[Confirmado — `Componentes/*.md`]**

| Componente | Ubicación | Función |
|-----------|-----------|---------|
| `PizarraBoard` | `components/pizarra/PizarraBoard.tsx` | Tablero Kanban en tiempo real (WebSocket) |
| `PizarraCard` | `components/pizarra/PizarraCard.tsx` | Tarjeta de equipo con chip de `parts_status` y prioridad VIP |
| `EquipmentDetail` | `components/equipment/EquipmentDetail.tsx` | Vista detallada; genera QR; sube informes PDF |
| `EquipmentForm` / `EquipmentTable` | `components/equipment/` | Ingreso individual/lote y listado operativo |
| `StatusChangeModal` | `components/equipment/StatusChangeModal.tsx` | Modal de transición workflow con OCC |
| `AuditoriaModelos` | `app/(dashboard)/auditoria-modelos/page.tsx` + `components/auditoria/` | Vista analítica: KPIs, Gantt por fase, Forecast, NLP |
| `Admin Managers` | `components/admin/` | `TechnicianManager`, `HolidayCalendarManager`, `BrandModelManager`, `PartManager` (usuarios integrado en `admin/usuarios/page.tsx`) |
| `Modales de Workflow` | `components/equipment/modals/` | 7 modales: `ModalAprobacionVentas`, `ModalCoordinacionCliente`, `ModalCulminadoODP`, `ModalDevolucionRepuestos`, `ModalEntregaLogistica`, `ModalEntregaRepuestos`, `ModalInformeODP` |
| UI base | `components/ui/` | `CabelabLogo`, `EmptyState`, `ToasterProvider` |
| Layout | `components/layout/` | `DashboardShell`, `Navbar`, `Sidebar` |

> [!NOTE]
> Verificado en código: `components/admin/UserManager.tsx` no existe como archivo separado; la administración de usuarios reside en `app/(dashboard)/admin/usuarios/page.tsx`. **[Confirmado en código fuente]**

---

## 13. Hooks Reactivos

**[Confirmado — `Hooks Reactivos.md`]**

| Hook | Archivo | Propósito |
|------|---------|-----------|
| `useUser` / `UserProvider` | `hooks/useUser.tsx` | Contexto de identidad en cliente (perfil pre-validado en servidor) |
| `useRealtimePizarra` | `hooks/useRealtimePizarra.ts` | Canal WebSocket Realtime; muta caché SWR en eventos INSERT/UPDATE |
| `useEquipmentList` | `hooks/useEquipmentList.ts` | Paginación, filtros facetados y revalidación reactiva |
| `useDashboardStats` | `hooks/useEquipmentList.ts` | KPIs globales desde `/api/stats` |
| `useEquipmentSearch` | `hooks/useEquipmentList.ts` | Búsqueda con debounce contra `/api/equipment/search` |
| `useEquipmentDetail` | `hooks/useEquipmentList.ts` | Detalle, historial y próximos estados de un equipo |
| `usePageTitle` | `hooks/usePageTitle.ts` | Sincroniza título del navegador con la vista activa |

---

## 14. Sistema Visual (Cyber Glassmorphism)

**[Confirmado — `Cyber Glassmorphism.md`]**

### Tokens de Color

| Token | Valor Hex | Uso |
|-------|-----------|-----|
| `bg-forge` | `#050811` | Fondo base oscuro |
| `bg-forge-mid` | `#090D1A` | Fondo medio |
| `bg-forge-high` / `bg-bg-elevated` | `#0E1424` | Fondo elevado; fondos sólidos en dropdowns |
| `amber-core` | `#00D2FF` | Acento eléctrico principal |
| `amber-glow` | `#38BDF8` | Acento secundario |
| `forge-orange` | `#6366F1` | Cobalto índigo |

### Regla de Oro — Dropdowns y Modales
Menús flotantes, modales y listas desplegables usan **fondo 100% sólido** (`#0E1424`) para garantizar contraste WCAG AA en entorno de taller. Prohibidas las transparencias en estos elementos.

### Tarjetas de Vidrio (`.glass-card`)
```css
background: rgba(12, 17, 32, 0.78);
backdrop-filter: blur(28px) saturate(190%);
border: 1px solid rgba(255, 255, 255, 0.09);
box-shadow: 0 14px 44px 0 rgba(0, 0, 0, 0.65),
            inset 0 1px 1px 0 rgba(255, 255, 255, 0.12);
```

---

## 15. Motor Predictivo y Analítico

**[Confirmado — `API Stats & Predictivo.md`]**

### Capacidades

- **KPIs globales** (`/api/stats`): total en taller, equipos en atraso (> 5 días), distribución por estado
- **Análisis por modelo** (`/api/stats/models`): tamaño de muestra histórica, días promedio, % desviación
- **Desglose avanzado** (`/api/stats/models/[model]`):
  - Percentiles **p20** y **p80** de duración por cada fase del servicio
  - **Lead time estimado** en días hábiles (descontando `non_business_days`)
  - **Categorización NLP** de motivos de retraso extraídos de notas en `status_history`

### Implementación (`lib/stats/model-forecast.ts`)

| Función | Propósito |
|---------|-----------|
| `diffDays()` | Diferencia en días entre dos fechas ISO |
| `median()` / `average()` | Estadística descriptiva de muestras |
| `percentile()` | Percentiles p20/p80 por fase |
| `addBusinessDays()` | Suma de días hábiles descontando fines de semana y `non_business_days` |
| `classifyDelayFactors()` | Clasificación NLP de motivos de retraso |
| `computeModelDeepStats()` | Desglose avanzado por modelo |
| `computeModelSummaries()` | Resumen comparativo entre modelos |

> [!NOTE]
> No hay resultados de benchmarks, pruebas de carga (K6) ni SLAs documentados en el vault. Existe `DOC_PERFORMANCE_LOAD_TEST_K6.md` en la raíz, pero sus resultados están **pendientes de validar**.

---

## 16. Expediente DNA

**[Confirmado — `Expediente DNA.md`]**

Historial técnico acumulado de un equipo físico a lo largo de toda su vida útil, indexado por `serial_number`.

- **Vista:** `app/(dashboard)/dna/page.tsx`
- **Endpoint interno:** `GET /api/equipment/serial/[serial]`
- **Endpoint público:** `GET /api/public/equipment/serial/[serial]`
- **Datos:** todos los `equipment_records` con el mismo `serial_number`, más su `status_history`
- **Uso operativo:** identificar fallas recurrentes y patrones de desgaste por cliente/modelo

---

## 17. Prioridades VIP

**[Confirmado — `Historial de Migraciones.md` (Mig. 011)]**

Los equipos tienen un campo `priority_level` con rango `0-3 estrellas`:

- Introducido en Migración 011 (`011_vip_priorities.sql`)
- La vista `equipment_with_status` fue creada en esta misma migración
- Visible en la `PizarraCard` y usable como criterio de filtro/ordenamiento

---

## 18. Migraciones SQL Relevantes (ADR de Evolución)

**[Confirmado — `Historial de Migraciones.md`]**

| Migración | Impacto Arquitectónico |
|-----------|----------------------|
| 004 | Trigger inmutable en `status_history` |
| 005 | RLS inicial (aislamiento por rol) |
| 013 | Hilos RFC 2822 (`email_thread_id`) |
| 018 | Lotes (`batch_id`) y asunto invariado |
| 019 | **Desacoplamiento taller/repuestos** (hito arquitectónico); añade `parts_status`, `approved_parts` y `parts_deliveries` (JSONB) |
| 020 | Tabla `non_business_days` para lead time en días hábiles |
| 021 | URLs de informe de servicio y certificado VRD |
| 022 | Transición directa mantenimiento → Listo para entrega |
| 023 | Fix RLS catálogo case-insensitive |
| 024 | **Unificación `Servicio culminado`** (estado canónico terminal técnico) |
| 025 | Endurecimiento RLS en `status_history` |
| 026 | Índices de rendimiento (`UPPER(fr_number)`, `UPPER(serial_number)`, `current_status_id + date_in`, OCC) |
| 027 | **Flujo paralelo de cotizaciones** (`quote_status` para Recepción) y actualización de `equipment_with_status` |

---

## 19. Incógnitas y Pendientes del Vault

> [!CAUTION]
> Las siguientes áreas tienen documentación ausente o contradictoria. **No inventar especificaciones para estas secciones.**

| Elemento | Estado | Acción Recomendada |
|---------|--------|--------------------|
| `Capa de API (Endpoints).md` | Archivo vacío (0 bytes) en el vault | **Cubierto aquí (§08)** con la tabla completa de endpoints verificada en código |
| `qrcode.react.md` | Archivo vacío (0 bytes) en el vault | **Resuelto:** `qrcode.react 4.2.0` en `package.json`; uso en `QRPrintModal.tsx` |
| `app/(dashboard)/equipos.md` | Archivo vacío (0 bytes) en el vault | **Cubierto** en `03_FLUJOS/flujo_recepcion.md` y §03 |
| `UserManager.tsx` | **Resuelto en código:** no existe archivo separado; la gestión reside en `app/(dashboard)/admin/usuarios/page.tsx` | Documentar en `Admin Managers.md` (pendiente en vault) |
| Mig. 026 (`performance_indexes`) | **Documentado aquí y en `DOCUMENTACION_PROYECTO/`** (pendiente en vault) | Actualizar `Historial de Migraciones.md` |
| Mig. 027 (`quote_status_parallel`) | **Documentado aquí y en `flujo_recepcion.md`** (pendiente en vault) | Actualizar `Historial de Migraciones.md` |
| Tablas sin ficha en vault: `technicians`, `catalog_brands`, `catalog_models`, `parts_catalog`, `part_compatibilities` | **Documentadas aquí (§09)** | Crear fichas en `Database/` si se desea paridad documental |
| Vista `equipment_with_status` | **Documentada aquí (§09)** | Crear ficha en `Database/` si se desea paridad documental |
| `parts_deliveries` como tabla | **Contradictorio:** el vault la describe como tabla; el código la implementa como columna JSONB de `equipment_records` | Corregir la nota del vault |
| Benchmarks de rendimiento | No documentados; existe `DOC_PERFORMANCE_LOAD_TEST_K6.md` sin resultados consolidados | Ejecutar pruebas de carga si se requieren SLAs |
| Costos de infraestructura | No documentados | Verificar con proveedor Supabase/Vercel |

---

## 20. Diagrama de Dependencias de Módulos

Ver diagramas interactivos en `02_ARQUITECTURA/diagramas/`:

- [Arquitectura Global](../02_ARQUITECTURA/diagramas/02_arquitectura_global.html)
- [Componentes UI](../02_ARQUITECTURA/diagramas/03_componentes_ui.html)
- [Comunicación e Integraciones](../02_ARQUITECTURA/diagramas/04_comunicacion_integraciones.html)
- [Infraestructura](../02_ARQUITECTURA/diagramas/05_infraestructura.html)

---

## 21. Glosario Técnico

| Término | Definición |
|---------|-----------|
| **OCC** | Optimistic Concurrency Control — control de concurrencia optimista vía `expected_status_id` |
| **ODP** | Orden de Diagnóstico y Presupuesto — informe PDF preliminar generado tras diagnóstico |
| **VRD** | Verificación, Revisión y Devolución — informe técnico final adjunto al cierre |
| **FR** | Número de ingreso correlativo (Folio de Recepción) |
| **DNA** | Expediente histórico acumulado de un equipo por número de serie |
| **batch_id** | UUID que agrupa equipos ingresados en la misma sesión de lote |
| **parts_status** | Estado del ciclo de logística de repuestos (desacoplado de workflow de taller) |
| **TOCTOU** | Time Of Check to Time Of Use — condición de carrera que OCC previene |
| **RLS** | Row Level Security — aislamiento de datos por rol en PostgreSQL/Supabase |
| **RFC 2822** | Estándar de formato de mensajes de correo electrónico (define In-Reply-To, References) |
| **Service Role** | Supabase service role key con acceso admin a la DB (uso restringido a `/api/public/*` solo lectura, `/api/users/*` y `force-status` tras validar superadmin) |
| **Cyber Glassmorphism** | Sistema de diseño visual oscuro con transparencias calibradas y acentos eléctricos |

---

## 22. Referencias del Vault

> Esta documentación parte de los archivos de `vault_context/` y fue contrastada con el código fuente el **2026-11-29**. Donde el vault y el código difieren, prevalece el código y se indica explícitamente. No se ha inventado ninguna especificación.

| Archivo | Sección(es) relacionada(s) |
|---------|---------------------------|
| `Arquitectura del Sistema.md` | §01, §03 |
| `Edge Proxy.md` | §03, §04 |
| `Server-First Auth.md` | §04 |
| `Concurrencia Optimista (OCC).md` | §06 |
| `Hilos de Correo RFC 2822.md` | §10 |
| `Cyber Glassmorphism.md` | §14 |
| `Dominio y Reglas de Negocio.md` | §04 |
| `Workflow de Taller.md` | §05 |
| `Logistica de Repuestos.md` | §07 |
| `Expediente DNA.md` | §16 |
| `Public QR Document.md` | §11 |
| `API Equipment.md` | §08.1 |
| `API Parts & Logistics.md` | §08.2 |
| `API Public.md` | §08.3 |
| `API Stats & Predictivo.md` | §08.4, §15 |
| `API Users & Auth.md` | §08.5 |
| `Base de Datos.md` | §09 |
| `equipment_records.md` | §09 |
| `Historial de Migraciones.md` | §09, §18 |
| `Supabase Clients.md` | §02 |
| `Hooks Reactivos.md` | §13 |
| `Mailer Service.md` | §10 |
| `PizarraBoard.md` | §12 |
| `Admin Managers.md` | §12 |
| `workflow_states.md` | §05 |
| `workflow_transitions.md` | §05 |

### Fuentes de Código y Documentos Raíz Verificados

| Fuente | Uso en esta documentación |
|--------|---------------------------|
| `package.json` | Versiones exactas del stack (§02) |
| `proxy.ts` | Rutas públicas, 401 JSON y barrera superadmin (§03, §04) |
| `lib/supabase/server.ts` | `createServerClient` / `createAdminClient` (§02, §04) |
| `lib/api/auth.ts` | `requireAuth` / `requireSuperadmin` (§04) |
| `lib/workflow/engine.ts` | Validación de transiciones y próximos estados (§05) |
| `lib/mail/mailer.ts` | Funciones y tolerancia a fallos de correo (§10) |
| `lib/stats/model-forecast.ts` | Percentiles, días hábiles y NLP (§15) |
| `supabase/migrations/001–027` | Esquema, RLS, triggers e índices (§09, §18) |
| `types/database.types.ts` | Contrato real de tablas y vista (§09) |
| `types/equipment.ts` / `types/user.ts` | Enums, permisos y estados por rol (§04, §05, §07) |
| `app/api/**/route.ts` | Inventario real de endpoints (§08) |
| `PROJECT_CONTEXT.md` | Contexto histórico y decisiones del proyecto |
| `DOC_PERFORMANCE_LOAD_TEST_K6.md` | Pruebas de carga (resultados pendientes) |
| `PRESENTACION_CLIENTE_SYNAPSE.md` | Material comercial complementario |
| `plan_ejecucion_synapse.md` | Plan de ejecución y alcance aprobado |

---

*Generado: 2026-11-29 · SYNAPSE v2.6.1 · Vault auditado + verificación directa en código fuente*
