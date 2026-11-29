# Presentación Comercial — SYNAPSE v2.6.1
## Plataforma de Gestión Integral para Taller de Equipos de Soldadura

> **Nota de rigor:** Este documento describe únicamente las capacidades operativas confirmadas en la documentación del sistema y verificadas en el código fuente el **2026-11-29**. No incluye proyecciones financieras, porcentajes de ROI, costos de implementación ni métricas de SLA no documentadas.

---

## 1. ¿Qué es SYNAPSE?

**SYNAPSE** es una plataforma web diseñada específicamente para administrar de punta a punta la operación de un taller de mantenimiento y reparación de máquinas de soldar. Centraliza en un solo lugar la recepción de equipos, el diagnóstico técnico, la aprobación de presupuestos, la logística de repuestos, la reparación en banco y la entrega final al cliente.

Su propósito es eliminar los cuellos de botella de comunicación entre recepción, taller, almacén y clientes, asegurando que cada equipo tenga una trazabilidad completa desde que ingresa hasta que sale del taller.

---

## 2. Problemas Operativos que Resuelve

| Situación habitual en taller | Cómo lo resuelve SYNAPSE |
|------------------------------|--------------------------|
| **Desorden en el seguimiento de órdenes** | Tablero visual en tiempo real (**Pizarra**) donde todos los equipos se ven organizados por etapa de atención. |
| **Falta de visibilidad para el cliente** | Notificaciones automáticas por correo electrónico agrupadas en una sola conversación continua, además de consulta instantánea mediante **código QR**. |
| **Tiempos muertos por espera de repuestos** | El avance del trabajo técnico en taller está **desacoplado** del estado de entrega de repuestos en almacén; el mecánico no queda bloqueado. |
| **Pérdida del historial de reparaciones** | Cada máquina conserva su **Expediente DNA** asociado a su número de serie, acumulando fallas previas, piezas cambiadas e informes técnicos. |
| **Errores por ediciones simultáneas** | Protección automática que evita que dos personas cambien el estado de una misma máquina al mismo tiempo sin darse cuenta. |
| **Dificultad para estimar fechas de entrega** | Motor analítico que calcula tiempos estimados por modelo de equipo considerando únicamente días hábiles y feriados configurados. |

---

## 3. ¿Cómo Funciona el Servicio Paso a Paso?

1. **Ingreso del equipo (Recepción):** Se registra la máquina de forma individual o en lote (por ejemplo, múltiples equipos de un mismo cliente). El sistema puede importar lotes desde archivos Excel y envía un único correo consolidado de confirmación.
2. **Diagnóstico técnico (Operaciones):** El mecánico evalúa la falla y se adjunta el informe preliminar en PDF para cotización.
3. **Aprobación del cliente:** Una vez aprobado el presupuesto, el equipo queda habilitado para reparación y se registra el desglose de repuestos físicos y servicios técnicos requeridos.
4. **Reparación y logística en paralelo:**
   - **En banco (Operaciones):** El técnico ejecuta la reparación y marca los servicios de mano de obra completados.
   - **En almacén (Almacén):** Se despachan los repuestos físicos (con control de entregas parciales, completas o devoluciones) sin frenar el registro del taller.
5. **Cierre técnico y entrega:** Al finalizar la reparación se adjunta el informe técnico final y el certificado de verificación, pasando al estado **Servicio culminado**, listo para que Recepción entregue el equipo al cliente (**Entregado**).

---

## 4. Capacidades Diferenciadoras

### Tablero Operativo en Tiempo Real
La **Pizarra** muestra todas las órdenes de trabajo en columnas por estado, con contadores de carga, alertas visuales de atraso y prioridad VIP (de 0 a 3 estrellas). Cuando un usuario actualiza un equipo, la pantalla de todos los demás operadores se actualiza al instante sin necesidad de recargar el navegador.

### Etiquetado y Consulta Pública por Código QR
Cada equipo recibe una etiqueta QR escaneable desde cualquier teléfono móvil en campo, **sin necesidad de usuario ni contraseña**:
- **Equipos con número de serie:** Muestran las especificaciones del equipo, el acceso directo al informe técnico en PDF y su historial acumulado de servicios (**Expediente DNA**).
- **Equipos sin placa de serie legible:** Se identifican mediante su folio de ingreso (FR) y muestran la ficha exclusiva de esa orden de trabajo.

### Hilos de Correo Continuos para el Cliente
En lugar de enviar correos sueltos y desconectados por cada cambio, SYNAPSE mantiene toda la comunicación de un ingreso (o lote completo) dentro de **un único hilo de correo electrónico**, facilitando que el cliente y el equipo comercial sigan toda la historia en Gmail u Outlook. Si el servicio de correo externo presenta una interrupción temporal, el taller sigue operando normalmente sin perder datos.

### Expediente DNA e Inteligencia por Modelo
- **Expediente DNA:** Permite consultar todo el historial clínico de una máquina por su número de serie para detectar fallas recurrentes o desgaste prematuro.
- **Auditoría de Modelos:** Analiza los registros históricos por marca y modelo, calcula rangos de duración por etapa, descuenta fines de semana y días inhábiles, y clasifica los motivos de retraso reportados en las notas del taller.

### Control de Acceso por Roles
Cada persona dentro de la organización accede únicamente a las funciones que le corresponden:
- **Recepción:** Ingresos individuales o por lote, búsquedas y entrega final al cliente.
- **Operaciones:** Diagnóstico, reparación en banco, marcado de servicios e informes técnicos.
- **Almacén:** Despacho y devolución de repuestos físicos.
- **Administración:** Métricas, auditoría de modelos y calendario de días inhábiles.
- **Visualizador:** Consulta de solo lectura para supervisión.
- **Superadmin:** Gobierno completo de usuarios, técnicos y reglas del flujo de trabajo.

---

## 5. Beneficios Operativos Comprobables

- **Trazabilidad completa:** Cada cambio de estado queda registrado por trigger SQL en `status_history`; cada entrega o devolución de repuestos se agrega como evento en `parts_deliveries` con fecha, usuario y notas, sin que la interfaz permita editar o borrar eventos anteriores.
- **Cotizaciones sin frenar el taller:** El estado de cotización (`PENDIENTE`, `EN_COTIZACION`, `COTIZACION_LISTA`) avanza en paralelo al flujo técnico y no bloquea el diagnóstico ni la reparación.
- **Continuidad operativa:** El desacoplamiento entre taller y almacén, junto con la tolerancia a fallos en notificaciones externas, evita detenciones innecesarias en la operación diaria.
- **Transparencia hacia el cliente:** Acceso móvil inmediato vía QR a fichas e informes en PDF y seguimiento ordenado por correo electrónico.
- **Decisiones basadas en datos reales:** Visibilidad sobre carga actual del taller, equipos con atraso y comportamiento histórico por modelo.

---

## 6. Información No Disponible en la Documentación Actual

Para una propuesta comercial formal hacia cliente final o directorio, los siguientes elementos **no se encuentran definidos en el repositorio documental actual** y requieren definición por parte del área comercial/operativa:
- Precios, licenciamiento y costos de infraestructura o soporte.
- Acuerdos de Nivel de Servicio (SLA) y garantías de disponibilidad.
- Métricas cuantitativas de retorno de inversión (ROI) o tiempos base previos a la implementación.

---

*Generado: 2026-11-29 · SYNAPSE v2.6.1 · Vault auditado + verificación directa en código fuente*
