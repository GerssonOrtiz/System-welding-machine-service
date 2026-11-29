# Referencias y Fuentes del Vault — SYNAPSE v2.6.1

> **Regla de integridad:** Ningún archivo original dentro de `vault_context/` fue modificado ni eliminado.  
> **Total de archivos `.md` en `vault_context/`:** 39 (36 con contenido, 3 vacíos de 0 bytes).

---

## 1. Índice Raíz del Vault

| Archivo | Estado | Rol |
|---------|--------|-----|
| `vault_context/00_Index/MOC.md` | Con contenido | Mapa de Contenido raíz del vault |

---

## 2. Arquitectura (`vault_context/Arquitectura/`)

| Archivo | Estado | Temas Documentados |
|---------|--------|--------------------|
| `Arquitectura del Sistema.md` | Con contenido | Principios Server-First, Desacoplamiento, OCC, Trazabilidad |
| `Concurrencia Optimista (OCC).md` | Con contenido | Validación `expected_status_id`, HTTP 409, revalidación SWR |
| `Cyber Glassmorphism.md` | Con contenido | Tokens visuales, contraste WCAG AA, regla sólida en dropdowns |
| `Edge Proxy.md` | Con contenido | `proxy.ts`, exenciones públicas, 401 JSON en `/api/*`, RBAC |
| `Hilos de Correo RFC 2822.md` | Con contenido | `batch_id`, `email_thread_id`, `In-Reply-To`, `References`, sin rollback |
| `Server-First Auth.md` | Con contenido | `getUser()` en `app/(dashboard)/layout.tsx`, `<UserProvider>` |

---

## 3. Dominio (`vault_context/Dominio/`)

| Archivo | Estado | Temas Documentados |
|---------|--------|--------------------|
| `Dominio y Reglas de Negocio.md` | Con contenido | Dimensiones del negocio y 6 roles `user_role_enum` |
| `Expediente DNA.md` | Con contenido | Historial acumulado por `serial_number` |
| `Logistica de Repuestos.md` | Con contenido | Ciclo desacoplado `parts_status`, `tipo !== 'SERVICIO'` vs `'SERVICIO'` |
| `Public QR Document.md` | Con contenido | Fichas públicas `/doc/[serial]` y `/doc/fr/[fr]` |
| `Workflow de Taller.md` | Con contenido | 7 estados canónicos del taller y reglas de transición |

---

## 4. Capa de API (`vault_context/API/` y raíz)

| Archivo | Estado | Temas Documentados |
|---------|--------|--------------------|
| `API/API Equipment.md` | Con contenido | CRUD de órdenes, lotes, OCC, import/export Excel, DNA |
| `API/API Parts & Logistics.md` | Con contenido | `deliver-parts`, `return-parts`, `toggle-service` |
| `API/API Public.md` | Con contenido | Endpoints públicos CORS abierto, solo `.select()` con `createAdminClient` |
| `API/API Stats & Predictivo.md` | Con contenido | KPIs, percentiles p20/p80, lead time hábil, NLP, días inhábiles |
| `API/API Users & Auth.md` | Con contenido | Gestión de usuarios, aprobación/bloqueo, reset, técnicos |
| `API/API Workflow.md` | Con contenido | Administración de estados y transiciones |
| `Capa de API (Endpoints).md` | **Vacío (0 bytes)** | Pendiente de documentar en el vault |

---

## 5. Base de Datos (`vault_context/Database/`)

| Archivo | Estado | Temas Documentados |
|---------|--------|--------------------|
| `Base de Datos.md` | Con contenido | Visión general relacional PostgreSQL en Supabase |
| `equipment_records.md` | Con contenido | Tabla nuclear de órdenes, URLs, hilos y logística |
| `Historial de Migraciones.md` | Con contenido | Catálogo SQL de migraciones 001 a 025 |
| `non_business_days.md` | Con contenido | Feriados y días inhábiles |
| `Database/parts_deliveries.md` | Con contenido (contradicho por código) | El vault la describe como log inmutable; en el código es una **columna JSONB** de `equipment_records` (Migración 019) |
| `status_history.md` | Con contenido | Log inmutable de auditoría vía trigger SQL |
| `user_profiles.md` | Con contenido | Perfiles RBAC vinculados a Supabase Auth |
| `workflow_states.md` | Con contenido | Estados del taller (`Servicio culminado`) |
| `workflow_transitions.md` | Con contenido | Transiciones dirigidas y `allowed_roles[]` |

---

## 6. Componentes UI (`vault_context/Componentes/`, `app/`, raíz)

| Archivo | Estado | Temas Documentados |
|---------|--------|--------------------|
| `Componentes/Admin Managers.md` | Con contenido | Gestores administrativos (`TechnicianManager.tsx`) |
| `Componentes/AuditoriaModelos.md` | Con contenido | KPIs, Gantt, Forecast, NLP de retrasos |
| `Componentes/EquipmentDetail.md` | Con contenido | Ficha técnica detallada, QR y PDFs |
| `Componentes/Modales de Workflow.md` | Con contenido | Modales de entrega/devolución y transición |
| `Componentes/PizarraBoard.md` | Con contenido | Tablero Kanban en tiempo real |
| `Componentes/PizarraCard.md` | Con contenido | Tarjeta de equipo con chip de repuestos y prioridad VIP |
| `app/(dashboard)/equipos.md` | **Vacío (0 bytes)** | Pendiente de documentar en el vault |
| `qrcode.react.md` | **Vacío (0 bytes)** | Pendiente de documentar en el vault |

---

## 7. Infraestructura (`vault_context/Infraestructura/`)

| Archivo | Estado | Temas Documentados |
|---------|--------|--------------------|
| `Hooks Reactivos.md` | Con contenido | `useUser`, `useRealtimePizarra`, `useEquipmentList`, `usePageTitle` |
| `Mailer Service.md` | Con contenido | `lib/mail/mailer.ts`, Resend API, tolerancia a fallos |
| `Supabase Clients.md` | Con contenido | `server.ts`, `client.ts`, `middleware.ts`, `createAdminClient` |

---

## 8. Trazabilidad de Diagramas Archify

| Diagrama HTML | Especificación JSON | Estado |
|---------------|---------------------|--------|
| `02_ARQUITECTURA/diagramas/arbol_jerarquico_proyecto.html` | `.archify/...` / `arbol_jerarquico_proyecto.candidate.json` | Validado (`showcase`) |
| `02_ARQUITECTURA/diagramas/mapa_modulos_subsistemas.html` | `mapa_modulos_subsistemas.candidate.json` | Validado (`showcase`) |
| `02_ARQUITECTURA/diagramas/mapa_dependencias.html` | `mapa_dependencias.candidate.json` | Validado (`showcase`) |
| `02_ARQUITECTURA/diagramas/mapa_documentos_vault.html` | `mapa_documentos_vault.candidate.json` | Validado (`showcase`) |
| `02_ARQUITECTURA/diagramas/01_contexto_general.html` | `.archify/architecture-01-contexto-*/candidate.json` | Validado (`showcase`) |
| `02_ARQUITECTURA/diagramas/02_arquitectura_global.html` | `.archify/architecture-02-global-*/candidate.json` | Validado (`showcase`) |
| `02_ARQUITECTURA/diagramas/03_componentes_ui.html` | `.archify/architecture-03-componentes-*/candidate.json` | Validado (`showcase`) |
| `02_ARQUITECTURA/diagramas/04_comunicacion_integraciones.html` | `.archify/architecture-04-comunicacion-*/candidate.json` | Validado (`showcase`) |
| `02_ARQUITECTURA/diagramas/05_infraestructura.html` | `.archify/architecture-05-infraestructura-*/candidate.json` | Validado (`showcase`) |
| `03_FLUJOS/diagramas/06_flujo_operativo_taller.html` | `.archify/workflow-06-*/candidate.json` | Validado (`showcase`) |
| `03_FLUJOS/diagramas/07_flujo_informacion.html` | `.archify/dataflow-07-*/candidate.json` | Validado (`showcase`) |
| `03_FLUJOS/diagramas/08_secuencia_transicion_occ.html` | `.archify/sequence-08-*/candidate.json` | Validado (`showcase`) |
| `03_FLUJOS/diagramas/09_secuencia_qr_publico.html` | `.archify/sequence-09-*/candidate.json` | Validado (`showcase`) |
| `03_FLUJOS/diagramas/10a_estados_taller_fase1.html` | `.archify/lifecycle-10a-taller-split/candidate.json` | Validado (`showcase`) |
| `03_FLUJOS/diagramas/10b_estados_taller_fase2.html` | `.archify/lifecycle-10b-taller-split/candidate.json` | Validado (`showcase`) |
| `03_FLUJOS/diagramas/11_estados_logistica_repuestos.html` | `.archify/lifecycle-11-*/candidate.json` | Validado (`showcase`) |

---

## 9. Verificación Contra Código Fuente (2026-11-29)

| Elemento | Estado verificado |
|----------|-------------------|
| Migraciones SQL | `001`–`027` en `supabase/migrations/` |
| API Routes | 39 archivos `route.ts` en `app/api/` |
| Páginas | 17 (`app/**/page.tsx`), 13 dentro de `(dashboard)` |
| Componentes | 33 archivos `.tsx` en `components/` |
| Tablas + vista | 11 tablas + `equipment_with_status` |
| Mailer | 11 métodos exportados en `lib/mail/mailer.ts` |
| `createAdminClient()` | `/api/public/*` (solo lectura), `/api/users/*` y `force-status` |

**Divergencias principales resueltas:** `parts_deliveries` es columna JSONB (no tabla); la importación Excel no usa Zod; el vault cita 4 funciones del mailer cuando existen 11; `workflow_states` contiene 9 registros con 7 estados canónicos.

---

*Generado: 2026-11-29 · SYNAPSE v2.6.1 · Vault auditado + verificación directa en código fuente*
