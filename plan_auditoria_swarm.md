# Plan de Auditoría Integral y Remediación con `/swarm`

Este documento define las indicaciones, topología de agentes y fases para ejecutar el objetivo descrito en [promt.md](file:///C:/Users/gorti/Desktop/System-welding-machine-service/promt.md) utilizando la capacidad de **Swarm** (`/swarm`).

---

## 1. Objetivo (según `promt.md`)

Auditar integralmente el proyecto **Synapse** (Next.js 16, React 19, TypeScript, Supabase, Tailwind CSS) para detectar, priorizar (`CRÍTICO` / `ALTO` / `MEDIO` / `BAJO`) y corregir de forma segura:

1. Vulnerabilidades de seguridad y malas prácticas.
2. Secretos, credenciales o datos sensibles expuestos.
3. Código duplicado o repetitivo (DRY).
4. Funciones o clases innecesariamente complejas.
5. Código muerto, imports y dependencias sin uso.
6. Errores potenciales, bugs y casos borde.
7. Problemas de rendimiento y consultas innecesarias.
8. Manejo incorrecto de errores y excepciones.
9. Problemas de arquitectura, organización y mantenibilidad.
10. Tipado débil, nombres poco claros y malas prácticas.

**Restricción clave:** No cambiar funcionalidades existentes sin justificación explícita. Entregar al final un resumen de cambios realizados y una lista de problemas pendientes (por ejemplo, los que requieran decisión de producto o migración de base de datos).

---

## 2. Arquitectura del Swarm (Roles y Workspaces)

Para evitar colisiones de edición y aprovechar el paralelismo del tablero compartido:

| Rol (`name`) | Workspace | Responsabilidad principal |
| :--- | :--- | :--- |
| **Coordinator** (tú) | `inherit` | Orquesta fases, consolida hallazgos, asigna ownership de archivos, integra cambios de `share` y redacta el reporte final. |
| `sec-auditor` | `inherit` (solo lectura) | Seguridad, auth/sesiones, RLS/Supabase, validación de inputs, exposición de secretos (`.env.local`, `NEXT_PUBLIC_*`), `proxy.ts`, API routes. |
| `arch-auditor` | `inherit` (solo lectura) | Arquitectura (`app/`, `components/`, `hooks/`, `lib/`, `types/`), DRY, complejidad, código muerto, imports/dependencias sin uso en `package.json`, tipado TypeScript. |
| `perf-bug-auditor` | `inherit` (solo lectura) | Bugs, casos borde, manejo de errores/excepciones, queries N+1 o redundantes a Supabase, re-renders y uso de `swr`/Next.js 16. |
| `fixer-backend` | `share` (escritura) | Aplica correcciones aprobadas en `app/api/`, `lib/`, `proxy.ts`, `types/`, `scripts/` y configuración (`next.config.ts`, `package.json`). |
| `fixer-frontend` | `share` (escritura) | Aplica correcciones aprobadas en páginas (`app/`), `components/` y `hooks/`. |
| `verifier` | `inherit` (solo lectura/verificación) | Tras integrar los cambios en el workspace principal, ejecuta `npx tsc --noEmit`, `npm run build` y las pruebas existentes en `tests/`, validando que no haya regresiones. |

> **Regla de oro de ownership:** En la Fase 3, `fixer-backend` y `fixer-frontend` nunca deben editar el mismo archivo. El Coordinator define la lista exacta de archivos permitidos en el `brief` de cada fixer.

---

## 3. Fases de Ejecución

### Fase 0: Inicialización y Línea Base
1. El usuario invoca `/swarm` con el prompt de la Sección 5.
2. El **Coordinator**:
   - Llama a `swarm(action="title", title="Auditoría Integral Synapse")` y carga la skill `swarm_pane` si aplica.
   - Verifica el estado base del repositorio antes de tocar nada (`git status`, `npx tsc --noEmit`, `npm run build`).
   - Recuerda a los agentes la regla de [AGENTS.md](file:///C:/Users/gorti/Desktop/System-welding-machine-service/AGENTS.md): revisar `node_modules/next/dist/docs/` si hay dudas sobre APIs de Next.js 16.

### Fase 1: Auditoría Paralela (Solo Lectura)
El Coordinator lanza en paralelo a los tres auditores (`workspace: "inherit"`):

- **`sec-auditor`**:
  - Revisar `app/api/**`, `proxy.ts`, `lib/**`, `supabase/**`, `next.config.ts`.
  - Buscar credenciales hardcodeadas, llaves privadas en código cliente, falta de validación con `zod`, fallos de autorización/RBAC o IDOR, inyecciones, y exposición indebida de datos sensibles en respuestas o logs.
- **`arch-auditor`**:
  - Revisar `package.json` vs imports reales (dependencias muertas).
  - Detectar archivos huérfanos, exports sin uso, lógica duplicada (DRY), funciones/componentes monolíticos de alta complejidad, `any` implícitos o explícitos y tipado débil en `types/`.
- **`perf-bug-auditor`**:
  - Revisar `hooks/**`, `components/**`, `app/**` y `lib/**`.
  - Detectar `try/catch` vacíos o errores silenciados, promesas sin `await`, race conditions, fugas de memoria/efectos, queries N+1 o `select('*')` innecesarios en Supabase, y problemas de caché/revalidación.

**Entregable de cada auditor en el tablero:** Lista estructurada de hallazgos con formato:
`[SEVERIDAD: CRÍTICO|ALTO|MEDIO|BAJO] [ARCHIVO:LÍNEA] Descripción | Impacto | Corrección sugerida | ¿Requiere cambio funcional? (Sí/No)`.

### Fase 2: Triaje y Plan de Remediación Seguro
El Coordinator recopila los reportes de los tres auditores y:
1. Elimina duplicados y ordena por `CRÍTICO > ALTO > MEDIO > BAJO`.
2. Separa los hallazgos en dos grupos:
   - **Aplicables ahora (seguros):** No alteran funcionalidad existente ni requieren cambios destructivos de esquema en producción.
   - **Pendientes / Requieren decisión:** Cambios que alteran reglas de negocio, contratos de API externos o migraciones sensibles de Supabase.
3. Da de baja (`kill`) a los auditores de Fase 1 una vez entregado su informe (si ya no se necesitan) para mantener el swarm limpio.

### Fase 3: Remediación Paralela (`workspace: "share"`)
El Coordinator spawnea a `fixer-backend` y `fixer-frontend` con `workspace: "share"` y listas de archivos **estrictamente disjuntas**:

- **`fixer-backend`**: Aplica correcciones `CRÍTICO`, `ALTO` y `MEDIO` (y `BAJO` de bajo riesgo) en `app/api/**`, `lib/**`, `proxy.ts`, `types/**`, `package.json`.
- **`fixer-frontend`**: Aplica correcciones en `app/**` (páginas/layouts), `components/**`, `hooks/**`.

Cada fixer debe:
- Aplicar cambios mínimos, limpios y sin alterar comportamiento funcional existente.
- Reportar en el tablero exactamente qué archivos modificó, qué hallazgos resolvió y qué hallazgos omitió por riesgo.

### Fase 4: Integración y Verificación
1. El **Coordinator** revisa los cambios de `fixer-backend` y `fixer-frontend` y los integra en el workspace principal (verificando que no haya conflictos ni efectos secundarios).
2. El Coordinator lanza a **`verifier`** (`workspace: "inherit"`):
   - Ejecuta `npx tsc --noEmit`.
   - Ejecuta `npm run build`.
   - Ejecuta o verifica los scripts/tests en `tests/` según corresponda.
   - Revisa `git diff` para confirmar que no quedaron secretos, `console.log` de depuración ni cambios funcionales no justificados.
3. Si `verifier` detecta algún fallo de compilación o regresión, el Coordinator solicita el ajuste puntual al fixer correspondiente antes de cerrar.

### Fase 5: Cierre y Reporte Final
1. El Coordinator termina (`kill`) los workers restantes tras confirmar que todo el trabajo quedó integrado y verificado.
2. Entrega al usuario el reporte final consolidado con:
   - Resumen ejecutivo por severidad (`CRÍTICO`, `ALTO`, `MEDIO`, `BAJO`).
   - Cambios aplicados (con enlaces a archivos modificados).
   - Verificaciones ejecutadas y sus resultados reales (`tsc`, `build`, `tests`).
   - Problemas que quedaron pendientes y justificación.

---

## 4. Criterios de Priorización

- **CRÍTICO:** Exposición de secretos/credenciales, bypass de autenticación/autorización, inyección, fuga de datos entre tenants/usuarios, pérdida de datos.
- **ALTO:** Bugs probables en flujos principales, manejo de errores roto que oculta fallos o tumba rutas, queries N+1 graves, tipado roto en contratos clave.
- **MEDIO:** Duplicación de lógica (DRY), funciones excesivamente complejas, validaciones faltantes en bordes no críticos, código muerto relevante.
- **BAJO:** Imports/dependencias sin uso, nombres poco claros, mejoras menores de legibilidad o micro-optimizaciones.

---

## 5. Prompt Listo para Ejecutar con `/swarm`

Puedes copiar y enviar el siguiente comando en el chat para iniciar el proceso:

```text
/swarm Lee @promt.md y sigue el plan definido en @plan_auditoria_swarm.md.
Actúa como Coordinator:
1. Inicializa el swarm y verifica la línea base (tsc / build).
2. Lanza en paralelo a sec-auditor, arch-auditor y perf-bug-auditor (workspace: "inherit") para auditar todo el proyecto.
3. Consolida y prioriza los hallazgos en CRÍTICO/ALTO/MEDIO/BAJO, separando los seguros de los que requieren decisión.
4. Lanza fixer-backend y fixer-frontend (workspace: "share") con ownership de archivos disjunto para aplicar las correcciones seguras sin cambiar funcionalidades existentes.
5. Integra los cambios, verifica con verifier (npx tsc --noEmit, npm run build y pruebas en tests/) y entrega el resumen final de cambios aplicados y problemas pendientes.
```
