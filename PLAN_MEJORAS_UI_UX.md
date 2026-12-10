# Plan de Mejoras UI/UX y Rendimiento — SYNAPSE

Este documento detalla las instrucciones y fases técnicas para implementar las mejoras solicitadas en el sistema:

1. **Formulario de registro de equipos multipaso** con mejor espaciado y resumen final.
2. **Optimización de carga y rediseño en pestañas** de la tarjeta/modal de información de equipos (`EquipmentDetail`).
3. **Tarjetas doradas para Garantías ESAB** (`service_type === 'GARANTIA_ESAB'`).
4. **Rediseño visual de prioridades VIP** (eliminando el efecto de "tarjeta seleccionada" y separando colores).

---

## Diagnóstico Actual del Código

Antes de ejecutar las fases, estos son los puntos clave detectados en el código fuente:

- **Formulario de registro (`components/equipment/EquipmentForm.tsx` + `components/equipment/EquiposClient.tsx`):**
  - Actualmente todo el formulario (datos del cliente + lista completa de equipos con sus campos expandidos) se renderiza en un único scroll dentro de un `Dialog.Content` de `max-w-[860px]`.
- **Detalle de equipo (`components/equipment/EquipmentDetail.tsx` + `app/api/equipment/[id]/details/route.ts` + `hooks/useEquipmentList.ts`):**
  - El modal tiene ~1,155 líneas y renderiza todas las secciones a la vez (ficha técnica, técnicos, observaciones, `OperatingTimesSection`, `PhaseTrackingSection`, repuestos y `StatusHistorySection`).
  - Al abrirse, `useEquipmentDetail(equipmentId)` bloquea la vista hasta que `GET /api/equipment/[id]/details` consulta `equipment_with_status` (`select('*')`), todo `status_history` (`select('*')`) y `WorkflowEngine.getNextStates()`, sin aprovechar los datos que la tarjeta padre (`PizarraCard` / `EquipmentTable`) ya tiene en memoria.
- **Colores VIP y Garantías ESAB (`components/pizarra/PizarraCard.tsx` + `tailwind.config.ts`):**
  - En `tailwind.config.ts`, `amber-core` (`#00D2FF`) y `amber-glow` (`#38BDF8`) son en realidad **Cyan** (el mismo color de foco/selección del sistema).
  - `PizarraCard` aplica `border-amber-core/70`, `shadow-vip-amber` y `animate-amber-pulse` a **toda la tarjeta**, haciendo que los equipos VIP parezcan tarjetas seleccionadas y saturando la pizarra.
  - `PizarraCardProps` aún no declara `service_type`, aunque `useRealtimePizarra` ya lo trae desde `equipment_with_status`.

---

## Fase 1: Formulario Multipaso y Espaciado (`EquipmentForm`)

**Archivos involucrados:**
- `components/equipment/EquipmentForm.tsx`
- `components/equipment/EquiposClient.tsx`

### Instrucciones paso a paso

1. **Ajustar contenedor y espaciado base (`EquiposClient.tsx`):**
   - Ampliar ligeramente el modal de registro si es necesario (ej. `max-w-[920px]`) y estandarizar el padding interno (`p-6 md:p-8`) con mejor separación entre header, stepper, contenido y footer fijo de navegación.
   - Aumentar el `gap` en grids de inputs (`gap-4` o `gap-5` en lugar de `gap-3`) y dar aire vertical (`space-y-5`) entre bloques lógicos.

2. **Implementar Stepper de 3 Pasos en `EquipmentForm.tsx`:**
   - Agregar estado `const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1)`.
   - Renderizar un indicador visual superior (Stepper) con los 3 pasos:
     - **Paso 1 — Datos del Cliente**
     - **Paso 2 — Equipos a Registrar**
     - **Paso 3 — Resumen y Confirmación**

3. **Contenido por paso y validaciones por transición:**
   - **Paso 1 (Cliente):** `ClientSelector`, RUC/DNI, Correo Electrónico y Celular en un grid limpio de 2 columnas (`grid-cols-1 md:grid-cols-2 gap-4`). Validar que `clientName` no esté vacío antes de permitir avanzar al Paso 2.
   - **Paso 2 (Equipos):** Lista de equipos con botones *Agregar otro equipo* y *Duplicar*. Para evitar saturación visual cuando hay varios equipos, mostrar los campos esenciales en grid (`FR`, `Tipo de Servicio`, `Prioridad VIP`, `Marca`, `Modelo`, `N° Serie`) y agrupar los campos de texto largo (`Falla reportada`, `Accesorios`, `Condición física`, `Observaciones`) en un bloque limpio de 2x2 con buen espaciado. Validar FR obligatorio y ausencia de FRs duplicados antes de avanzar al Paso 3.
   - **Paso 3 (Resumen Final):**
     - Mostrar una tarjeta resumen con los datos del cliente (Nombre, RUC/DNI, Correo, Teléfono) y un botón discreto *"Editar cliente"* que regrese al Paso 1.
     - Mostrar una lista/tabla resumen de todos los equipos a registrar (N° FR, Marca/Modelo, Serie, Tipo de Servicio, Nivel VIP, Falla reportada y Accesorios) con botón *"Editar equipos"* que regrese al Paso 2.
     - El botón final **"Confirmar y Registrar Ingreso"** ejecuta el `POST /api/equipment/create` solo desde el Paso 3.

---

## Fase 2: Rediseño en Pestañas y Carga Rápida de `EquipmentDetail`

**Archivos involucrados:**
- `components/equipment/EquipmentDetail.tsx`
- `components/pizarra/PizarraCard.tsx` y `components/equipment/EquipmentTable.tsx`
- `hooks/useEquipmentList.ts`
- `app/api/equipment/[id]/details/route.ts` (y opcionalmente un nuevo endpoint `/api/equipment/[id]/history/route.ts`)

### Arquitectura sugerida (Carga Instantánea + Paralela)

Para eliminar la espera percibida al abrir la tarjeta de un equipo, se recomienda combinar **3 optimizaciones**:

1. **Apertura instantánea con datos ya cargados (`initialEquipment`):**
   - Pasar el objeto `equipment` que ya poseen `PizarraCard` y `EquipmentTable` como prop opcional `initialEquipment` hacia `EquipmentDetail`.
   - Usar ese objeto para renderizar de inmediato la cabecera (FR, Cliente, Marca/Modelo, Estado, Técnicos, Repuestos, VIP) sin mostrar una pantalla de carga en blanco.

2. **Separar la vista en Pestañas (Tabs):**
   - **Pestaña 1: `Información Principal`** (visible al instante):
     - Cabecera identificadora, estado actual y botones de acción (`Cambiar Estado`, `Imprimir QR`, `Repuestos`, `Editar`).
     - Ficha técnica básica (Marca, Modelo, Serie, Tipo de Servicio, Prioridad, Fecha de ingreso, Técnicos asignados).
     - Falla reportada por el cliente, accesorios, condición física y observaciones.
     - Lista de repuestos/servicios aprobados (`approved_parts`) y estado de cotización.
   - **Pestaña 2: `Historial y Tiempos`** (carga en paralelo en segundo plano):
     - `OperatingTimesSection` (tiempos operativos).
     - `PhaseTrackingSection` (seguimiento por fases).
     - `StatusHistorySection` (línea de tiempo completa de `status_history`).
     - Enlace al *Expediente DNA* por número de serie.

3. **Carga paralela en backend y prefetch (Recomendado):**
   - **Opción A (División de endpoints — recomendada):**
     - `GET /api/equipment/[id]/details?include_history=false` (o `/summary`): devuelve solo la ficha del equipo + `next_states` (consulta muy liviana y rápida para la Pestaña 1).
     - `GET /api/equipment/[id]/history`: devuelve `status_history` y datos de auditoría para la Pestaña 2.
     - Al abrir `EquipmentDetail`, ambos `useSWR` se disparan **en paralelo**: la Pestaña 1 se actualiza casi al instante y la Pestaña 2 ya está lista cuando el usuario hace clic en ella (o muestra un skeleton local solo dentro de esa pestaña si aún no termina).
   - **Opción B (Prefetch al pasar el cursor):**
     - En `PizarraCard`, al hacer `onMouseEnter`, precargar el chunk dinámico de `EquipmentDetail` (`import('@/components/equipment/EquipmentDetail')`) y/o invocar `preload('/api/equipment/${id}/details', fetcher)` de SWR para que al hacer clic la respuesta ya esté en caché.

---

## Fase 3: Tarjetas Doradas para Garantías ESAB

**Archivos involucrados:**
- `components/pizarra/PizarraCard.tsx`
- `tailwind.config.ts` (opcional para tokens semánticos `esab-gold`)
- `components/equipment/EquipmentTable.tsx` / `EquipmentDetail.tsx` (badge de servicio)

### Instrucciones paso a paso

1. **Exponer `service_type` en `PizarraCardProps`:**
   - Añadir `service_type?: 'GARANTIA_CABELAB' | 'GARANTIA_ESAB' | 'REVISION_GENERAL' | string` en la interfaz `PizarraCardProps` (`components/pizarra/PizarraCard.tsx`).
   - Verificar que `useRealtimePizarra.ts` (usa `select('*')` sobre `equipment_with_status`) y `app/api/equipment/route.ts` ya incluyen `service_type` (confirmado: ambos lo proyectan).

2. **Aplicar diseño Dorado exclusivo para `GARANTIA_ESAB`:**
   - Definir una variable `const isEsabWarranty = equipment.service_type === 'GARANTIA_ESAB'`.
   - Estilo de la tarjeta en `PizarraCard` cuando `isEsabWarranty === true`:
     - Fondo degradado dorado sutil sobre vidrio oscuro: `bg-gradient-to-br from-yellow-500/15 via-amber-500/10 to-yellow-900/15`.
     - Borde dorado definido: `border-yellow-500/50 hover:border-yellow-400/80`.
     - Sombra cálida discreta: `shadow-[0_0_15px_rgba(234,179,8,0.18)]`.
     - **Badge identificativo:** Añadir un chip compacto `ESAB` o `GARANTÍA ESAB` en tono dorado (`bg-yellow-500/20 text-yellow-300 border border-yellow-400/40`) junto al modelo/técnicos para reconocimiento inmediato.
   - Asegurar buen contraste WCAG con el texto del cliente (`text-amber-50` o `text-text-forge`) para que no pierda legibilidad sobre el fondo dorado.

---

## Fase 4: Rediseño de Prioridades VIP (Sin Saturar Toda la Tarjeta)

**Archivos involucrados:**
- `tailwind.config.ts`
- `components/pizarra/PizarraCard.tsx`
- `app/globals.css` (si hay clases/animaciones asociadas a `animate-amber-pulse`)

### Principios de Diseño

1. **Separar significados de color:**
   - **Cyan (`#00D2FF`)**: Exclusivo para estado activo / selección / foco del sistema.
   - **Dorado (`#EAB308` / `#FACC15`)**: Exclusivo para **Garantía ESAB**.
   - **Color VIP (Nuevo):** Usar una paleta cálida/distintiva que no compita con los dos anteriores, por ejemplo **Magenta / Fucsia Neón** (`#E879F9` / `#D946EF`) o **Coral / Rojo Intenso** (`#FB7185` / `#F43F5E`).

2. **No iluminar toda la franja ni el borde completo:**
   - Eliminar `shadow-vip-amber`, `animate-amber-pulse`, `hover:bg-amber-core/15` y los bordes `border-amber-core/70` de toda la tarjeta `PizarraCard`.
   - Dejar el contenedor de la tarjeta con su borde neutro (`border-white/[0.08]`), excepto si es Garantía ESAB (borde dorado).

3. **Remarcar VIP en un elemento principal y focalizado:**
   - **Indicador principal:** Convertir la etiqueta VIP junto al FR en un **badge/pill de prioridad bien definido** (con icono de estrella/corona/flama) y opcionalmente destacar el **número de FR** o un **acento en la esquina superior derecha**, manteniendo limpio el resto de la tarjeta:
     - **VIP 1 (Prioridad Baja/Media):** Pill discreto `border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-300` (`★ VIP 1`).
     - **VIP 2 (Prioridad Alta):** Pill más marcado `border-fuchsia-400/60 bg-fuchsia-500/20 text-fuchsia-200` (`★★ VIP 2`) + acento de color en el texto del FR.
     - **VIP 3 (Crítico / Urgente):** Pill sólido de alto contraste `bg-rose-500 text-white shadow-[0_0_10px_rgba(244,63,94,0.45)]` (`★★★ VIP 3`) + un punto indicador en la esquina, sin parpadear toda la tarjeta.

---

## Orden Recomendado de Implementación

1. **Fase 4 + Fase 3 (PizarraCard y Tokens):** Son cambios visuales aislados y de alto impacto inmediato en la pizarra; resuelven el conflicto visual entre selección, VIP y ESAB antes de tocar formularios o modales.
2. **Fase 2 (EquipmentDetail en Pestañas + Carga Rápida):** Mejora directamente la velocidad percibida en la operación diaria del taller y recepción.
3. **Fase 1 (EquipmentForm Multipaso + Resumen):** Refactorización del flujo de ingreso de nuevos equipos con validación paso a paso.
