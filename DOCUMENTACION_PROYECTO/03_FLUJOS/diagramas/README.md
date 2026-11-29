# Diagramas de Flujos — SYNAPSE v2.6.1

> Todos los diagramas fueron generados con **Archify 3.3.2** y pasaron los 4 gates: `validate → deliver → check → browser-check`.
> Para el detalle verificado en código del **Flujo de Recepción y Cotizaciones Paralelas**, ver [../flujo_recepcion.md](../flujo_recepcion.md).

## Flujos Operativos

| # | Diagrama | Tipo | Archivo |
|---|----------|------|---------|
| 06 | Flujo Operativo de Taller | workflow | [06_flujo_operativo_taller.html](06_flujo_operativo_taller.html) |
| 07 | Flujo de Información | dataflow | [07_flujo_informacion.html](07_flujo_informacion.html) |

## Secuencias

| # | Diagrama | Tipo | Archivo |
|---|----------|------|---------|
| 08 | Secuencia: Transición OCC | sequence | [08_secuencia_transicion_occ.html](08_secuencia_transicion_occ.html) |
| 09 | Secuencia: Flujo QR Público | sequence | [09_secuencia_qr_publico.html](09_secuencia_qr_publico.html) |

## Estados y Ciclos de Vida

| # | Diagrama | Tipo | Archivo | Notas |
|---|----------|------|---------|-------|
| 10 | Estados Taller — Ciclo Completo (01→07) | lifecycle | [10a_estados_taller_fase1.html](10a_estados_taller_fase1.html) + [10b_estados_taller_fase2.html](10b_estados_taller_fase2.html) | Nodo de enlace: **Aprobado (04)** |
| 11 | Estados Logística de Repuestos | lifecycle | [11_estados_logistica_repuestos.html](11_estados_logistica_repuestos.html) | |

> [!NOTE]
> Los diagramas `10a` y `10b` representan juntos el **ciclo completo del workflow de taller** (7 estados canónicos).
> El estado **Aprobado** (04) es el nodo de enlace: 10a cubre Recepción→Aprobación y 10b cubre Reparación→Entrega.
> El diagrama unificado en Mermaid se encuentra en `04_DOCUMENTACION_TECNICA/documentacion_tecnica.md § 05`.

---

*Generado: 2026-11-29 · Archify 3.3.2 · Calidad: showcase*
