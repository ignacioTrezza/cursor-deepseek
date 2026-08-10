# ADR 002 — Companion tools fuera del kit SDD

- Estado: Propuesto
- Fecha: 2026-08-05
- Decisores: Arquitectura SDD

## Contexto

A medida que el spec-hub crece (cientos de `SRS-*`, múltiples contratos por boundary, matrices por repo, backlog multi-rol), el Markdown crudo en git deja de escalar para ciertos perfiles:

- **Gerencia / producto**: necesita vista navegable de requisitos, flujos y estado sin leer archivos sueltos.
- **Onboarding**: un nuevo dev necesita entender el mapa de flujos y dependencias entre `SRS-*` → `API-*` → módulo.
- **QA**: quiere ver criterios de aceptación agrupados por flujo, no por archivo.

El starter SDD **no debe incluir una UI** (es un molde copiable, no un producto). Pero la necesidad de UX de lectura existe y va a crecer.

Ver hueco documentado: H-UX en plan de huecos SDD.

## Decision

1. **Las herramientas companion (viewer, flow UI) viven en repo/app aparte**, fuera del kit SDD starter.
2. **La verdad sigue siendo Markdown + IDs + git** en el spec-hub. Las apps companion **leen y escriben el mismo árbol de archivos MD**; no introducen una base de datos ni formato propietario.
3. **Datos de flujos se versionan en el repo** bajo `producto/flujos/` (o path acordado) como Markdown estructurado con IDs. La app companion los renderiza; el repo es el source of truth de los datos del flujo.
4. **El DoD no depende del companion**: si la app companion está caída, git + Cursor + CI siguen cerrando el proceso. El companion es una proyección de conveniencia, no un eslabón del flujo.

## Consecuencias

### Positivas

- El kit SDD sigue siendo copiable y liviano (sin dependencias de UI).
- La UI puede evolucionar a su propio ritmo (framework, deploy, auth) sin inflar el molde.
- Separación clara de responsabilidades: el repo es la base de datos; la app es el visor.
- Múltiples companions pueden coexistir (uno para producto, otro para QA) leyendo el mismo árbol.

### Negativas / trade-offs

- Dos repos para mantener en vez de uno (aunque el companion es opcional).
- Sincronización de formato: si el companion espera cierto schema de Markdown, hay que documentarlo como contrato (parte del spec-hub).
- El companion necesita acceso al repo (clone, API de git) para leer los MD; no es un sistema standalone.

## Alternativas evaluadas

1. **Incluir UI en el starter (Next.js, Vite, etc.)**: infla el molde, agrega dependencias, rompe el principio de "kit copiable". Descartado.
2. **Base de datos separada + sync desde MD**: introduce dual-source-of-truth; el MD se desactualiza. Descartado.
3. **GitHub Pages / MKDocs desde el mismo repo**: viable para docs estáticos, pero no cubre vistas interactivas de flujos, matrices filtrables ni trazabilidad clickeable. Puede ser complemento, no reemplazo.
