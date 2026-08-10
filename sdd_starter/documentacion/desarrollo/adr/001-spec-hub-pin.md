# ADR 001 — Spec-hub versionado y pin de consumidores

- Estado: Propuesto
- Fecha: 2026-08-05
- Decisores: Arquitectura SDD

## Contexto

El SDD starter define `producto/` como la fuente de verdad **FINAL** de producto (SRS, contratos, glosario, arquitectura). En un escenario multi-repo con N repos de código (FE, BFF, DB/PLSQL, QA) que consumen esos specs, surgen los siguientes problemas:

1. **Sin versionado publicable**: `producto/` vive en el repo del spec-hub pero no hay artefacto versionado (tag, package, tarball) que los consumidores puedan referenciar.
2. **Sin pin de versión**: cada repo de código asume "lo último de main" sin saber qué versión de specs implementa, lo que genera drift silencioso entre lo que el código cita (`SRS-RQF-042`) y lo que el hub define.
3. **Contratos monolíticos**: un solo `CONTRATO-API.md` para BFF + MS + DB genera hot files y conflictos de merge entre equipos que no comparten boundary.

Ver huecos documentados: H-VER, H-HUB, H-BR en plan de huecos SDD.

## Decision

1. **El spec-hub publica `producto/` versionado con SemVer mediante tags git**: `specs-vX.Y.Z`.
2. **Política de bump**:
   - **PATCH**: correcciones de redacción, tipografía, claridad sin cambio de significado.
   - **MINOR**: nuevo requisito compatible (`SRS-RQF-*` nuevo, campo opcional en contrato, glosario nuevo).
   - **MAJOR**: breaking change de contrato (`API-*` removido, cambio de firma, cambio de comportamiento de un `SRS-RQF-*` existente).
3. **Cada repo de código declara su pin** en un archivo `SPEC_PIN` (o variable de entorno CI `SPEC_VERSION`), con la versión de specs que implementa. CI del consumidor falla si el código referencia `SRS-*` / `API-*` que no existen en esa versión pinneada.
4. **IDs estables son el API de trazabilidad**: `SRS-RQF-*`, `API-*`, `INT-*` no dependen de rutas de archivo ni números de línea. El pin de versión gobierna qué IDs son válidos.
5. **Contratos se parten por boundary** (ver ADR 004 si aplica): `CONTRATO-BFF.md`, `CONTRATO-DB.md` (o carpeta `contratos/`). Cada boundary tiene su propio owner y ciclo de bump.

### Mecanismo de distribución

El tag git versiona los specs, pero los consumidores necesitan acceder a los IDs válidos para una versión dada sin clonar el spec-hub entero. Se definen dos mecanismos, en orden de preferencia:

1. **Static site (recomendado)**: el spec-hub se deploya como sitio estático (companion doc-viewer, ver ADR 002). Una build por tag genera `docs.ecosistema.com/vX.Y.Z/` que expone:
   - **Visor humano**: navegación de specs, flujos, trazabilidad.
   - **`/vX.Y.Z/ids.json`**: array plano de todos los IDs (`SRS-*`, `API-*`) válidos en esa versión. Los consumidores lo consumen con `--specs-url` en CI.
   - El deploy se activa con tag `specs-v*` (automation A-DEPLOY-DOCS, L3).

2. **Git archive (alternativa)**: si no hay static site, `git archive --remote=<hub-url> specs-vX.Y.Z -- producto/ | tar x` en un paso previo del CI. Más lento pero no requiere infraestructura extra.

En ambos casos, `tools/validate-ids.mjs` acepta `--specs-url` y `--specs-dir` como fuentes externas. Si ninguna se pasa, lee `producto/` local (modo spec-hub).

## Consecuencias

### Positivas

- Cada repo de código sabe exactamente contra qué versión de specs implementa.
- CI puede validar que los IDs referenciados existen en la versión pinneada (hard gate), sin necesidad de acceso git al spec-hub (vía `--specs-url` contra `ids.json`).
- Los contratos por boundary bajan la contención de merge entre equipos.
- El bump de versión del hub es explícito y auditable (tag git).

### Negativas / trade-offs

- Requiere disciplina de bump: cada cambio en `producto/` que toque un contrato o requisito debe ir acompañado de bump de versión y tag.
- Los consumidores deben actualizar su pin para absorber nuevas versiones del hub (no es automático).
- Partir contratos introduce más archivos que mantener sincronizados (mitigado por CODEOWNERS por boundary).

## Alternativas evaluadas

1. **Submodule de git**: acopla el workflow de clones y ramas; el pin es implícito (commit hash) y pierde semántica SemVer.
2. **Paquete npm `@org/sdd-specs`**: agrega dependencia de registry npm; para specs que son Markdown puro, un tag git es más simple y no requiere build step.
3. **Monorepo con todo el código + specs**: rompe el modelo spec-hub independiente y fuerza a todos los equipos a un solo repo, lo que escala mal con 6+ FEs.
