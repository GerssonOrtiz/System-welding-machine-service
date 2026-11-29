# Mapa General del Conocimiento — SYNAPSE v2.6.1

> Fase 2: Cerebro del Proyecto. Consolida las entidades, jerarquías, dependencias, subsistemas y relaciones documentales extraídas del `vault_context/`, contrastadas con el código fuente el **2026-11-29**.

## 1. Diagramas Generados con Archify

| Mapa | Tipo Archify | Archivo HTML | Fuente JSON |
|---|---|---|---|
| **Árbol Jerárquico del Proyecto** | `tree` | [arbol_jerarquico_proyecto.html](file:///C:/Users/gorti/Desktop/System-welding-machine-service/DOCUMENTACION_PROYECTO/02_ARQUITECTURA/diagramas/arbol_jerarquico_proyecto.html) | `candidate.json` en `.archify/` |
| **Mapa General del Conocimiento (Módulos y Subsistemas)** | `architecture` | [mapa_modulos_subsistemas.html](file:///C:/Users/gorti/Desktop/System-welding-machine-service/DOCUMENTACION_PROYECTO/02_ARQUITECTURA/diagramas/mapa_modulos_subsistemas.html) | `candidate.json` en `.archify/` |
| **Mapa de Dependencias y Flujo de Datos** | `architecture` | [mapa_dependencias.html](file:///C:/Users/gorti/Desktop/System-welding-machine-service/DOCUMENTACION_PROYECTO/02_ARQUITECTURA/diagramas/mapa_dependencias.html) | `candidate.json` en `.archify/` |
| **Mapa de Documentos y Relaciones del Vault** | `architecture` | [mapa_documentos_vault.html](file:///C:/Users/gorti/Desktop/System-welding-machine-service/DOCUMENTACION_PROYECTO/02_ARQUITECTURA/diagramas/mapa_documentos_vault.html) | `candidate.json` en `.archify/` |

*(Los enlaces se activan tras completar la generación y validación con `finalize` de Archify).*

## 2. Resumen Estructural del Cerebro del Proyecto

- **Proyecto Principal:** SYNAPSE v2.6.1 — Plataforma de gestión operativa, logística, trazabilidad y analítica predictiva para taller de servicio de máquinas de soldar.
- **6 Dimensiones Documentales:**
  1. **Arquitectura:** `Edge Proxy`, `Server-First Auth`, `Concurrencia Optimista (OCC)`, `Hilos de Correo RFC 2822`, `Cyber Glassmorphism`.
  2. **Dominio:** `Workflow de Taller` (cadena canónica de 7 estados; `workflow_states` conserva 9 registros por compatibilidad), `Logística de Repuestos` (`parts_status`: `SIN_REPUESTOS`, `PARCIAL`, `COMPLETO`), `Cotizaciones paralelas` (`quote_status`), `Expediente DNA`, `Public QR Document`.
  3. **Capa API:** `Equipment`, `Parts & Logistics`, `Users & Auth`, `Workflow`, `Stats & Predictivo`, `Public`.
  4. **Componentes UI:** `PizarraBoard`, `PizarraCard`, `EquipmentDetail`, `Modales de Workflow` (7 modales), `AuditoriaModelos` (5 subcomponentes), `Admin Managers` (4+1 managers).
  5. **Base de Datos (Supabase PostgreSQL):** `equipment_records`, `status_history`, `workflow_states`, `workflow_transitions`, `user_profiles`, `non_business_days`, `technicians`, `catalog_brands`, `catalog_models`, `parts_catalog`, `part_compatibilities` + la vista `equipment_with_status`. **`parts_deliveries` es una columna JSONB de `equipment_records` (Migración 019), no una tabla.** **Migraciones destacadas:** `026_performance_indexes.sql` (índices funcionales y de pizarra) y `027_quote_status_parallel.sql` (columna `quote_status` con estados `PENDIENTE/EN_COTIZACION/COTIZACION_LISTA`), ambas documentadas en `DOCUMENTACION_PROYECTO/`.
  6. **Infraestructura:** `Supabase Clients` (`server.ts`, `client.ts`, `middleware.ts`), `Mailer Service` (`lib/mail/mailer.ts`, Resend API), `Hooks Reactivos` (`useUser`, `useRealtimePizarra`, `useEquipmentList`, `useEquipmentSearch`, `useEquipmentDetail`, `useDashboardStats`, `usePageTitle`), `lib/stats/model-forecast.ts` y `lib/env.ts`.
