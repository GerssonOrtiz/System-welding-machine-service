# Índice Maestro de Documentación — SYNAPSE v2.6.1

> **Sistema:** SYNAPSE v2.6.1 — Gestión de Taller de Máquinas de Soldar  
> **Fecha de generación:** 2026-11-29  
> **Última revisión contra código:** 2026-11-29  
> **Motor de diagramación:** Archify 3.3.2 (perfil `showcase`)

### Estado de Verificación del Repositorio

| Elemento | Cantidad verificada |
|----------|--------------------:|
| Migraciones SQL (`supabase/migrations/`) | 27 (`001`–`027`) |
| Rutas de página (`app/**/page.tsx`) | 17 |
| Rutas del grupo `(dashboard)` | 13 |
| API Routes (`app/api/**/route.ts`) | 39 |
| Componentes React (`components/**/*.tsx`) | 33 |
| Tablas PostgreSQL + 1 vista | 11 tablas + `equipment_with_status` |
| Archivos del vault auditado | 39 `.md` (36 con contenido, 3 vacíos) |

---

## Estructura de Entregables

### 00 · Índice y Mapas Generales
- [README.md](README.md) — Índice maestro de toda la documentación generada.
- [MAPA_GENERAL.md](MAPA_GENERAL.md) — Mapa general del sistema, inventario y arquitectura resumida.

### 01 · Análisis del Vault (`01_ANALISIS/`)
- [auditoria_vault.md](../01_ANALISIS/auditoria_vault.md) — Auditoría integral del vault con clasificación de rigor.
- [inventario_documental.md](../01_ANALISIS/inventario_documental.md) — Inventario de los 39 archivos `.md` de `vault_context/`.
- [inconsistencias.md](../01_ANALISIS/inconsistencias.md) — Brechas, enlaces huérfanos, archivos de 0 bytes y desfaces con migraciones.

### 02 · Arquitectura y Mapas de Conocimiento (`02_ARQUITECTURA/diagramas/`)
- [README.md](../02_ARQUITECTURA/diagramas/README.md) — Índice de diagramas de arquitectura.
- **Mapas de Conocimiento (Fase 2):**
  - [arbol_jerarquico_proyecto.html](../02_ARQUITECTURA/diagramas/arbol_jerarquico_proyecto.html)
  - [mapa_modulos_subsistemas.html](../02_ARQUITECTURA/diagramas/mapa_modulos_subsistemas.html)
  - [mapa_dependencias.html](../02_ARQUITECTURA/diagramas/mapa_dependencias.html)
  - [mapa_documentos_vault.html](../02_ARQUITECTURA/diagramas/mapa_documentos_vault.html)
- **Diagramas Especializados de Arquitectura (Fase 3):**
  - [01_contexto_general.html](../02_ARQUITECTURA/diagramas/01_contexto_general.html)
  - [02_arquitectura_global.html](../02_ARQUITECTURA/diagramas/02_arquitectura_global.html)
  - [03_componentes_ui.html](../02_ARQUITECTURA/diagramas/03_componentes_ui.html)
  - [04_comunicacion_integraciones.html](../02_ARQUITECTURA/diagramas/04_comunicacion_integraciones.html)
  - [05_infraestructura.html](../02_ARQUITECTURA/diagramas/05_infraestructura.html)

### 03 · Flujos, Secuencias y Estados (`03_FLUJOS/`)
- [flujo_recepcion.md](../03_FLUJOS/flujo_recepcion.md) — Especificación verificada en código del flujo de recepción, ingreso por lotes y cotizaciones paralelas (`quote_status`).
- [diagramas/README.md](../03_FLUJOS/diagramas/README.md) — Índice de diagramas de flujos y estados.
- [06_flujo_operativo_taller.html](../03_FLUJOS/diagramas/06_flujo_operativo_taller.html)
- [07_flujo_informacion.html](../03_FLUJOS/diagramas/07_flujo_informacion.html)
- [08_secuencia_transicion_occ.html](../03_FLUJOS/diagramas/08_secuencia_transicion_occ.html)
- [09_secuencia_qr_publico.html](../03_FLUJOS/diagramas/09_secuencia_qr_publico.html)
- [10_estados_taller_completo.html](../03_FLUJOS/diagramas/10_estados_taller_completo.html) *(fusión de 10a Recepción→Aprobación + 10b Reparación→Entrega)*
- [11_estados_logistica_repuestos.html](../03_FLUJOS/diagramas/11_estados_logistica_repuestos.html)

### 04 · Documentación Técnica (`04_DOCUMENTACION_TECNICA/`)
- [documentacion_tecnica.md](../04_DOCUMENTACION_TECNICA/documentacion_tecnica.md) — Especificación técnica integral (secciones 01–22).

### 05 · Documentación Comercial (`05_DOCUMENTACION_COMERCIAL/`)
- [presentacion_comercial.md](../05_DOCUMENTACION_COMERCIAL/presentacion_comercial.md) — Presentación ejecutiva orientada a negocio y operación.

### 07 · Portal Interactivo (`07_PORTAL_INTERACTIVO/`)
- [index.html](../07_PORTAL_INTERACTIVO/index.html) — Portal web autocontenido con navegación interactiva hacia todos los diagramas y secciones.

### 08 · Referencias (`08_REFERENCIAS/`)
- [referencias.md](../08_REFERENCIAS/referencias.md) — Catálogo completo de fuentes del Vault (`vault_context/`) y trazabilidad de artefactos.
