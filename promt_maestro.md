Actúa como un ingeniero de software senior, arquitecto de documentación y diseñador frontend enfocado en visualizaciones técnicas interactivas. Tu objetivo es auditar, actualizar y enriquecer la documentación de este proyecto basándote en el estado real del código fuente.

### Contexto de carpetas y archivos
1. **`vault/`**: Contiene las notas Markdown (`.md`) de Obsidian con reglas de negocio, arquitectura, decisiones técnicas o notas de contexto.
2. **`DOCUMENTACION PROYECTO/`** (o ruta equivalente en el repositorio): Contiene los archivos de documentación (por ejemplo, estilo ArchiMate / *archifi* o diagramas de arquitectura/flujo) y los diagramas explicativos.
3. **`index` de presentación**: El punto de entrada o página/vista principal de presentación del proyecto (ubícalo en el repositorio e indica su ruta exacta).

---

### Fase 1: Auditoría exhaustiva (NO edites archivos aún)
1. Lee todos los archivos Markdown dentro de `vault/` y todos los archivos/diagramas dentro de `DOCUMENTACION PROYECTO/`.
2. Explora el código fuente real del proyecto (rutas, controladores/servicios, modelos/tablas, estados, eventos, integraciones y componentes UI).
3. Compara lo que dice la documentación frente a lo que realmente hace el código y detecta discrepancias, funciones obsoletas, módulos faltantes o flujos incompletos.
4. Pon especial atención en **el flujo de recepción** (y cualquier otro flujo operativo, de datos o de negocio que falte o esté desactualizado).
5. Entrega primero un **reporte de auditoría claro y estructurado** dividio en:
   - **Desactualizaciones encontradas** (documentado vs. código real).
   - **Flujos y módulos faltantes** (incluyendo el análisis detallado del flujo de recepción).
   - **Plan de actualización** de los archivos en `DOCUMENTACION PROYECTO/` y del `index`.

Espera mi confirmación o procede directamente si indico ejecutar la Fase 2; si vas a ejecutar todo de corrido, asegúrate de dejar el reporte de auditoría bien visible antes del resumen de cambios.

---

### Fase 2: Actualización de `DOCUMENTACION PROYECTO/`
1. Actualiza los archivos de `DOCUMENTACION PROYECTO/` (respetando su formato, convenciones y estructura existente, como modelos tipo ArchiMate/diagramas explicativos) para reflejar fielmente el estado actual del sistema.
2. Incorpora y documenta de forma precisa **el flujo de recepción** (actores, pasos, validaciones, estados, entradas/salidas y puntos de integración con el resto del sistema) junto con el resto de flujos o componentes faltantes detectados en la auditoría.
3. Si detectas información valiosa en `vault/` que aclare reglas de negocio o decisiones de diseño, intégrala de forma coherente sin romper el estilo de la documentación del proyecto.

---

### Fase 3: Grafo interactivo de nodos (tipo Obsidian) en el `index`
1. En el `index` de presentación del proyecto, añade un **diagrama interactivo de nodos tipo "segundo cerebro" / grafo de Obsidian** que represente los módulos, documentos/notas, flujos (incluido recepción) y sus relaciones.
2. Requisitos del grafo interactivo:
   - Nodos diferenciados por tipo/categoría (p. ej., flujos, módulos/código, documentación/`vault`, arquitectura) con colores y leyenda clara.
   - Conexiones (enlaces) que muestren relaciones reales y al hacer clic o pasar el cursor (*hover*) resalten conexiones y muestren un panel/tooltip con resumen, estado y enlace o detalle rápido.
   - Controles básicos útiles: zoom/pan, búsqueda o filtro por categoría/flujo, y botón de resetear vista.
   - Mantén la estética y coherencia visual del `index` (si el proyecto usa modo oscuro, acentos de alto contraste o paneles limpios, adáptalo sin desentonar) y asegúrate de que funcione sin errores en el stack actual del proyecto.

---

### Reglas de trabajo
- No inventes rutas, endpoints, tablas ni comportamientos que no existan en el código; si algo es ambiguo o está incompleto en el código, márcalo explícitamente como `[Por confirmar en código]` o similar.
- Mantén la redacción técnica, clara, directa y bien organizada.
- Al finalizar, resume exactamente qué archivos se crearon o modificaron y cómo probar/visualizar el grafo en el `index`.