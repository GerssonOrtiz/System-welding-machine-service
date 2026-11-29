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

### Frontend y Framework

| Tecnología | Versión | Rol |
|-----------|---------|-----|
| Next.js | 16 (App Router) | Framework web principal con SSR, RSC y Edge Middleware |
| React | — | UI interactiva (Server Components + Client Components) |
| Tailwind CSS | — | Sistema de estilos (Cyber Glassmorphism) |
| SWR | — | Gestión de caché reactiva y revalidación automática |
| qrcode.react | — | Generación de códigos QR en componentes cliente |

> [!NOTE]
> Next.js 16 introduce cambios breaking respecto a versiones anteriores. Ver `node_modules/next/dist/docs/` antes de modificar cualquier código del framework. **[Confirmado — AGENTS.md]**

### Backend e Infraestructura

| Tecnología | Rol |
|-----------|-----|
| Supabase (PostgreSQL) | Base de datos relacional con RLS, Triggers y Realtime WebSockets |
| Supabase Auth SSR | Autenticación con cookies HTTP-only seguras |
| Resend API | Correo transaccional con soporte RFC 2822 |
| Zod | Validación de esquemas en importación masiva Excel `.xlsx` |

### Clientes de Supabase (`lib/supabase/`) **[Confirmado — `Supabase Clients.md`]**

| Módulo | Contexto de Uso |
|--------|----------------|
| `server.ts` (`createServerClient`) | Server Components, API Routes — lee y sincroniza cookies HTTP-only |
| `server.ts` (`createAdminClient`) | Endpoints `/api/public/*` exclusivamente; sólo usa `.select()` |
| `client.ts` (`createClient`) | Componentes cliente; gestiona canal WebSocket Realtime |
| `middleware.ts` (`updateSession`) | Edge Proxy; valida expiración y refresca tokens perimetralmente |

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

- `requireAuth()` — Verifica sesión activa; retorna `401` si no hay sesión
- `requireSuperadmin()` — Exige `is_superadmin = true`; retorna `403` si falla

---

## 05. Workflow de Taller

### Máquina de Estados (`current_status_id`) **[Confirmado — `Workflow de Taller.md`, `workflow_states.md`]**

```
En espera de diagnóstico  (01)
        ↓ inicia diagnóstico (Mecánico/Operaciones)
En diagnóstico             (02)
        ↓ genera ODP — informe preliminar PDF
Pendiente de aprobación    (03)
        ↓ Ventas aprueba presupuesto
Aprobado                   (04)  ──→ [Dispara parts_status = 'SIN_REPUESTOS' en paralelo]
        ↓ Operaciones inicia trabajo en banco
En mantenimiento           (05)
        ↓ ODP adjunta informe final + certificado VRD
Servicio culminado         (06)  ← ESTADO CANÓNICO (Migración 024; reemplaza "Listo para entrega")
        ↓ Recepción entrega equipo a cliente
Entregado                  (07)  ← TERMINAL
```

**Transición directa (Migración 022):** `En mantenimiento` → `Entregado` (bypass al culminado en casos especiales).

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
| GET | `/api/equipment/export` | Exportación a Excel `.xlsx` o `.csv` |
| POST | `/api/equipment/import` | Carga masiva Excel vía `xlsx` con validación imperativa en servidor |
| GET | `/api/equipment/search` | Búsqueda por FR, serie, cliente, marca o modelo |
| GET | `/api/equipment/serial/[serial]` | Expediente DNA histórico por serie |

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
> Los endpoints `/api/public/` usan exclusivamente `createAdminClient()` con cláusulas `.select()`. Ningún POST, PUT o DELETE está permitido bajo esta ruta.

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

### Tablas Principales **[Confirmado — `Base de Datos.md`]**

| Tabla | Propósito |
|-------|-----------|
| `equipment_records` | Tabla nuclear: órdenes de trabajo, estados, URLs, hilos, logística |
| `workflow_states` | Definición de los 7 estados canónicos del taller |
| `workflow_transitions` | Matriz de transiciones válidas y `allowed_roles[]` |
| `status_history` | Log inmutable de auditoría (insert-only, trigger automático) |
| `parts_deliveries` | Registro inmutable de entregas y devoluciones de repuestos |
| `user_profiles` | Perfiles RBAC vinculados a `auth.users` de Supabase |
| `non_business_days` | Feriados para cálculo de lead time en días hábiles |
| `technicians` | Catálogo de mecánicos [no tiene archivo en vault — pendiente de validar] |

### Campos Clave de `equipment_records` **[Confirmado — `equipment_records.md`]**

```
Identidad:   id (UUID), fr_number, serial_number, brand, model, client_name
Timestamps:  date_in, date_diagnostic, date_approved, date_repaired, date_out
Estados:     current_status_id (FK → workflow_states), priority_level (0-3 VIP)
Documentos:  report_url, service_report_url, vrd_certificate_url (Google Drive)
Logística:   parts_status, approved_parts (JSONB)
Hilos:       email_thread_id, email_thread_subject, batch_id (UUID)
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
  → 1 único correo consolidado (sendIngresoTaller)
  → email_thread_id = <Message-ID normalizado>
  → email_thread_subject = "[Asunto Base]"
  
POST /api/equipment/[id]/update-status (cada transición)
  → sendTransicionEstado(email_thread_id, email_thread_subject)
  → Cabeceras: In-Reply-To + References
  → Asunto: "RE: [Asunto Base]"
  → Hilo continuo en Gmail / Outlook
```

### Funciones del Mailer Service (`lib/mail/mailer.ts`)

| Función | Disparador |
|---------|-----------|
| `sendIngresoTaller()` | Creación de orden (individual o lote) |
| `sendTransicionEstado()` | Cambio de `current_status_id` |
| `sendEntregaLogistica()` | `deliver-parts` por Almacén |
| `sendReboteRepuestos()` | `return-parts` (devolución) |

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
- Exento en Edge Proxy
- `createAdminClient()` con exclusividad `.select()` — sin escritura posible

---

## 12. Componentes UI Clave

**[Confirmado — `Componentes/*.md`]**

| Componente | Ubicación | Función |
|-----------|-----------|---------|
| `PizarraBoard` | `app/(dashboard)/pizarra/` | Tablero Kanban en tiempo real (WebSocket) |
| `PizarraCard` | — | Tarjeta de equipo con chip de `parts_status` |
| `EquipmentDetail` | — | Vista detallada; genera QR; sube informes PDF |
| `StatusChangeModal` | — | Modal de transición workflow con OCC |
| `AuditoriaModelos` | — | Vista analítica: KPIs, Gantt por fase, Forecast, NLP |
| `Admin Managers` | `app/(dashboard)/admin/` | `TechnicianManager`, `HolidayCalendarManager`, `BrandModelManager`, `PartManager` (gestión de usuarios integrada en `admin/usuarios/page.tsx`) |
| `Modales de Workflow` | — | ModalEntregaRepuestos, ModalDevolucionRepuestos, ModalEntregaLogistica |

> [!NOTE]
> Verificado en código: `components/admin/UserManager.tsx` no existe como archivo separado; la administración de usuarios reside en `app/(dashboard)/admin/usuarios/page.tsx`. **[Confirmado en código fuente]**

---

## 13. Hooks Reactivos

**[Confirmado — `Hooks Reactivos.md`]**

| Hook | Propósito |
|------|-----------|
| `useUser` / `UserProvider` | Contexto de identidad en cliente (perfil pre-validado en servidor) |
| `useRealtimePizarra` | Canal WebSocket Realtime; muta caché SWR en eventos INSERT/UPDATE |
| `useEquipmentList` | Paginación, filtros facetados y revalidación reactiva |
| `usePageTitle` | Sincroniza título del navegador con la vista activa |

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
background: rgba(12, 17, 32, 0.82);
backdrop-filter: blur(28px);
filter: saturate(200%);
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

> [!NOTE]
> No hay resultados de benchmarks, pruebas de carga (K6) ni SLAs documentados en el vault. Métricas de rendimiento están **pendientes de validar**.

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
| 019 | **Desacoplamiento taller/repuestos** (hito arquitectónico) |
| 022 | Transición directa mantenimiento → Entregado |
| 023 | Fix RLS catálogo case-insensitive |
| 024 | **Unificación `Servicio culminado`** (estado canónico terminal técnico) |
| 025 | Endurecimiento RLS en `status_history` |
| 026 | Índices de rendimiento (`fr_number`, `serial_number`, OCC, pizarra) |
| 027 | **Flujo paralelo de cotizaciones** (`quote_status` para Recepción) |

---

## 19. Incógnitas y Pendientes del Vault

> [!CAUTION]
> Las siguientes áreas tienen documentación ausente o contradictoria. **No inventar especificaciones para estas secciones.**

| Elemento | Estado | Acción Recomendada |
|---------|--------|--------------------|
| `Capa de API (Endpoints).md` | Archivo vacío (0 bytes) | Completar con endpoints completos del sistema |
| `qrcode.react.md` | Archivo vacío (0 bytes) | Documentar versión, configuración y opciones QR usadas |
| `app/(dashboard)/equipos.md` | Archivo vacío (0 bytes) | Documentar la vista `/equipos` y sus filtros |
| `UserManager.tsx` | **Resuelto en código:** no existe archivo separado; la gestión reside en `app/(dashboard)/admin/usuarios/page.tsx` | Documentar en `Admin Managers.md` |
| Mig. 026 (`performance_indexes`) | **Documentado en `DOCUMENTACION_PROYECTO/`** (pendiente en Vault) | Actualizar `Historial de Migraciones.md` |
| Mig. 027 (`quote_status_parallel`) | **Documentado en `DOCUMENTACION_PROYECTO/` y `flujo_recepcion.md`** (pendiente en Vault) | Actualizar `Historial de Migraciones.md` |
| Tablas sin vault: `technicians`, `catalog_brands`, `catalog_models`, `parts` | No documentadas | Crear archivos en `Database/` |
| Vista `equipment_with_status` | Mencionada en Mig. 011 pero sin archivo vault | Documentar campos y uso |
| Benchmarks de rendimiento | No documentados | Ejecutar pruebas de carga si se requieren SLAs |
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
| **Service Role** | Supabase service role key con acceso admin a la DB (uso restringido a `/api/public/`) |
| **Cyber Glassmorphism** | Sistema de diseño visual oscuro con transparencias calibradas y acentos eléctricos |

---

## 22. Referencias del Vault

> Todos los datos de esta documentación provienen exclusivamente de los archivos en `vault_context/`. No se ha inventado ninguna especificación.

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

---

*Generado: 2026-11-29 · SYNAPSE v2.6.1 · Basado íntegramente en vault_context/ auditado*
