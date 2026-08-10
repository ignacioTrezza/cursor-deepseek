# SDD Starter — Spec-Driven Development

Plantilla reutilizable de **desarrollo guiado por especificación**, extraída del proceso validado en TAS 2026 y desacoplada de ese producto.

> Este directorio es **autónomo**: se puede copiar fuera del monorepo TAS y usarse como base de otro proyecto. No commitear ni compartir `node_modules/` (se regeneran con install).

## Qué es

Un esqueleto de documentación + configuración Cursor + **CI de enforcement** para que un proyecto nuevo arranque con:

1. **Specs finales** en `documentacion/producto/` (glosario, PRD, SRS, arquitectura, contratos por boundary).
2. **Cantera** en `documentacion/insumos/` (`FTE-*`) para arranque en frío desde fuentes crudas.
3. **Trabajo en curso** en `documentacion/desarrollo/` (proceso, backlog multi-rol, evolución, ADR, comunicación, matriz).
4. **Gobernanza de agentes** en `.cursor/rules/` + skills en `.cursor/skills/` + hook de inbox + commands + CLIs en `tools/`.
5. **CI hard gate (L4)**: scripts `tools/validate-*.mjs` + workflow `.github/workflows/sdd-dod.yml` que bloquean merges sin trazabilidad.
6. **Catálogo de automations** en `documentacion/desarrollo/automations/` (contrato documentado; creación en dashboard Cursor).
7. **Modelo multi-repo Enterprise**: spec-hub versionado, `SPEC_PIN`, contratos por boundary, `este_proyecto/` distingue ecosistema vs repo de código.

## Qué no es

- No es un template de framework (Angular/React/Nest/etc.).
- No copia contenido de TAS (requisitos, EVOs, layout kiosk, mocks).
- No impone Linear ni un tracker externo: el backlog vive en Markdown versionado.
- No crea las Cursor Automations en el dashboard (documenta el contrato; la creación es paso de adopción).

## Requisitos

- **Node.js >= 22** en PATH (hook H-01, MCP, ingesta, bootstrap, validate scripts).
- Cursor (rules / skills / commands / MCP).

## Install de dependencias

Hay dos paquetes Node bajo `tools/` (`mcp-specs`, `ingesta`). **No** versionar `node_modules/`.

### Opcion A -- bootstrap (recomendado)

Instala deps, valida skills/rules/backlog y opcionalmente clona `comunicacion-<svc>/`:

```bat
node tools\bootstrap-sdd.mjs --svc backend
```

Repeti `--svc` por cada contraparte. Usa `--skip-npm` solo si ya corriste el install a mano.

### Opcion B -- a mano

```bat
cd tools\mcp-specs
npm install
cd ..\ingesta
npm install
```

## Como instanciar

1. Copia `sdd_starter/` al repo destino (o usalo como base del monorepo/spec-hub).
2. Renombra o ajusta la raiz documental si hace falta (por defecto: `documentacion/`).
3. Corre el **Install** (seccion anterior).
4. Completa `producto/` (glosario -> PRD -> SRS -> arquitectura -> contrato), **o** ingeri fuentes y destila:
   - `node tools\ingesta\src\index.js --from C:\ruta\fuentes`
   - Command `/destilar-fuente` / skill `destilar-fuentes`
5. Ajusta roles en `desarrollo/backlog/routes.json` si hace falta (seed Enterprise: frontend, backend, bff, db, qa, producto).
6. Define `SPEC_PIN` con la version de specs que implementa este repo.
7. Lo especifico de este repo -> `desarrollo/este_proyecto/` (ver README ahi: distingue spec-hub vs repo de codigo).
8. Abri el repo en Cursor: rules, skills y hook H-01 se activan; verifica MCP `sdd-specs` en verde.
9. Commands en la paleta `/` (`.cursor/commands/`). Inventario: `documentacion/desarrollo/AGENTES.md`.

## Arranque en frio (cantera)

```mermaid
flowchart LR
  fuentes[Fuentes] --> ingesta[tools/ingesta]
  ingesta --> insumos[insumos FTE]
  insumos --> destilar[destilar-fuentes]
  destilar --> producto[producto/]
```

## Arquitectura documentada (ADRs)

Decisiones de arquitectura que gobiernan el starter y el modelo Enterprise. Ver `documentacion/desarrollo/adr/`.

| ADR | Titulo | Estado |
|-----|--------|--------|
| 001 | [Spec-hub versionado y pin de consumidores](documentacion/desarrollo/adr/001-spec-hub-pin.md) | Propuesto |
| 002 | [Companion tools fuera del kit SDD](documentacion/desarrollo/adr/002-companion-outside.md) | Propuesto |
| 003 | [Enforcement del DoD en cuatro capas](documentacion/desarrollo/adr/003-enforcement-layers.md) | Propuesto |
| 008 | [Doc-viewer como paquete compartido](documentacion/desarrollo/adr/008-doc-viewer-paquete.md) | Aceptado |

## Enforcement del DoD (L1-L4)

El starter define cuatro capas progresivas, de blanda a dura:

| Capa | Mecanismo | Bloquea merge |
|------|-----------|---------------|
| **L1** | Rules + skills (`.cursor/rules/`, `.cursor/skills/`) | No |
| **L2** | Hooks locales (`.cursor/hooks.json`) | No |
| **L3** | Cursor Automations (contrato en `desarrollo/automations/`; creacion en dashboard) | Opcional |
| **L4** | CI scripts `tools/validate-*.mjs` + workflow `.github/workflows/sdd-dod.yml` | **Si** |

Sin L4, Enterprise no cierra olvidos. Ver ADR 003 para detalle completo.

### Scripts de validacion (L4)

| Script | Que valida |
|--------|------------|
| `tools/validate-matriz.mjs` | IDs `SRS-*`/`API-*` referenciados en codigo tienen fila en matriz con estado no Pendiente |
| `tools/validate-ids.mjs` | IDs referenciados existen en `producto/` (no huerfanos) |
| `tools/validate-version-header.mjs` | SemVer valido + bump cuando cambia contenido de `producto/` |

Workflow CI: `.github/workflows/sdd-dod.yml` corre los 3 en cada PR.

## Automations (contrato, no dashboard)

Catalogo documentado en `documentacion/desarrollo/automations/`. Creacion en dashboard Cursor es paso de adopcion; el starter documenta el **que** y el **contrato**.

| ID | Trigger | Que hace |
|----|---------|----------|
| A-PR-DoD | PR opened/pushed | Verifica matriz, EVO, Version bump |
| A-PR-Check | Check run en PR | Puente L3->L4 (check `sdd-dod`) |
| A-MERGE-EVO | PR merged | Alerta si falta EVO post-merge |
| A-CRON-STALE | Cron semanal | Reporta backlog abandonado |
| A-PUSH-HUB | Push a `producto/**` | Verifica tag y bump en spec-hub |
| A-DEPLOY-DOCS | Tag `specs-v*` creado | Build + deploy static site + `ids.json` |
| A-NOTIFY-CONSUMERS | Deploy exitoso | Notifica repos del ecosistema nueva version |

## Modelo multi-repo (ecosistema Enterprise)

### Spec-hub

Un repositorio central (este starter) concentra la verdad del ecosistema:

- **`producto/`**: SRS, PRD, glosario, arquitectura (compartido por todos los repos de codigo).
- **Contratos por boundary**: `CONTRATO-BFF.md`, `CONTRATO-DB.md` (cada boundary con su owner y ciclo de version).
- **`SPEC_PIN`**: version SemVer de los specs (`0.1.0`). Se taggea con `specs-vX.Y.Z`.
- **Politica de bump**: PATCH = claridad; MINOR = requisito nuevo compatible; MAJOR = breaking de contrato/comportamiento.
- **`este_proyecto/`**: gobernanza del ecosistema, onboarding, como agregar repos, decisiones que afectan a todo el ecosistema.

### Repos de codigo (FE, BFF, backend, DB/SQL, QA)

Cada repo de codigo clona el esqueleto `desarrollo/` con:

- **Matriz de trazabilidad local** (no la del hub; evita el archivo mas conflictivo).
- **`este_proyecto/`**: especifico de ESE repo (entornos de deploy, tooling local como MCP sqlcl, reglas de equipo, runbooks, convenciones propias).
- **`comunicacion-<servicio>/`**: borradores de integracion con pares (FE<->BFF, backend<->DB).
- **`SPEC_PIN`**: version del spec-hub que implementa. CI falla si el codigo cita IDs no presentes en esa version.

Los **IDs estables** (`SRS-*`, `INT-*`, `API-*`, `ADR-*`, `EVO-*`, `FTE-*`) son el puente entre todos los repos.

```mermaid
flowchart TB
  subgraph specHub["Spec-Hub (ecosistema)"]
    productoShared["producto/<br/>SRS, PRD, Glosario, Arquitectura"]
    contratosShared["CONTRATO-BFF.md<br/>CONTRATO-DB.md"]
    specHubPin["SPEC_PIN (v0.1.0)"]
    specHubEste["este_proyecto/<br/>gobernanza ecosistema"]
  end

  subgraph repoFE["Repo Frontend"]
    feMatriz["matriz local"]
    feEste["este_proyecto/<br/>deploy, tooling FE"]
    feCom["comunicacion-bff/"]
    fePin["SPEC_PIN"]
  end

  subgraph repoBE["Repo Backend"]
    beMatriz["matriz local"]
    beEste["este_proyecto/<br/>deploy, tooling BE"]
    beCom["comunicacion-db/"]
    bePin["SPEC_PIN"]
  end

  subgraph repoDB["Repo DB/SQL"]
    dbMatriz["matriz local"]
    dbEste["este_proyecto/<br/>MCP sqlcl, reglas equipo"]
    dbCom["comunicacion-backend/"]
    dbPin["SPEC_PIN"]
  end

  specHub -->|"SPEC_PIN + IDs estables"| repoFE
  specHub -->|"SPEC_PIN + IDs estables"| repoBE
  specHub -->|"SPEC_PIN + IDs estables"| repoDB
```

### Backlog multi-rol (Enterprise)

Roles seed en `desarrollo/backlog/routes.json`:

| Rol | Tag inbox | Responsabilidad tipica |
|-----|-----------|------------------------|
| `frontend` | `@para:frontend` | UI, estado cliente, accesibilidad |
| `backend` | `@para:backend` | Logica de negocio server-side, APIs |
| `bff` | `@para:bff` | Orquestacion, agregacion, adaptacion por cliente |
| `db` | `@para:db` | Base de datos, PL/SQL, migraciones, esquemas |
| `qa` | `@para:qa` | Testing, criterios de aceptacion, regresiones |
| `producto` | `@para:producto` | Vision de producto, PRD, priorizacion |

Cada rol tiene su carpeta con `a_<rol>.md` (pedidos) y `de_<rol>.md` (respuestas).

## Actualizar el starter

Los proyectos instanciados con el starter pueden recibir mejoras de versiones nuevas sin perder sus personalizaciones. El script `tools/upgrade-sdd.mjs` clasifica los cambios en tres categorías según `CHANGELOG.md`:

- **Safe overlay:** rules, skills, commands, hooks, MCP, tools de validación. Se sobrescriben automáticamente con backup (`.bak`).
- **Merge candidate:** proceso, backlog, plantillas, adopción. Se muestra el diff y se pide confirmación antes de sobrescribir.
- **No touch:** producto, evolución, este_proyecto, comunicación. Nunca se modifica.

La versión actual del proyecto se guarda en `.sdd-version` (creada por bootstrap).

### Uso

```bat
:: Vista previa de lo que cambiaría (sin aplicar)
node tools\upgrade-sdd.mjs --source ..\sdd-starter-v0.2.0 --to 0.2.0 --dry-run

:: Aplicar safe overlays, preguntar por merge candidates
node tools\upgrade-sdd.mjs --source ..\sdd-starter-v0.2.0 --to 0.2.0

:: Aplicar todo sin preguntar (merge candidates se sobrescriben con backup)
node tools\upgrade-sdd.mjs --source ..\sdd-starter-v0.2.0 --to 0.2.0 --yes
```

1. Descargá o cloná una copia fresca del starter en la versión target.
2. Corré el upgrade con `--source` apuntando a esa copia y `--to` con la versión.
3. Revisá los cambios con `git diff` antes de commitear.

### Qué actualiza y qué no

| Tipo | Ejemplos | Comportamiento |
|------|----------|----------------|
| Safe overlay | `.cursor/`, `tools/mcp-specs/`, `tools/validate-*.mjs` | Sobrescrito automático |
| Merge candidate | `documentacion/desarrollo/PROCESO-DESARROLLO.md`, `AGENTES.md`, `backlog/routes.json` | Diff + confirmación |
| No touch | `documentacion/producto/`, `insumos/`, `evolucion/`, `este_proyecto/`, `comunicacion-*/`, `SPEC_PIN` | Nunca se toca |

## Doc-viewer enterprise (multi-proyecto)

Los specs de cada proyecto pueden publicarse en un doc-viewer centralizado accesible desde `docs.mi-org.com/{eco}/{proyecto}/vX.Y.Z/`.

### Cómo registrar tu proyecto

1. Agregá una entry en `ORG/sdd-config/registry.json` (ver [`registry.template.json`](registry.template.json) como referencia).
2. Validá con `node tools/validate-registry.mjs`:
   ```bat
   node tools\validate-registry.mjs registry.json
   ```
3. Creá un PR en `ORG/sdd-config`. Al mergear a main, el CI deploya `registry.json` al doc-viewer server.
4. La próxima vez que taggees `specs-v*` en tu spec-hub, el doc-viewer rebuildeará tu proyecto automáticamente.

### Estructura de `registry.json`

| Campo | Descripción |
|-------|-------------|
| `ecosystems.<id>.name` | Nombre descriptivo del ecosistema |
| `projects.<id>.repo` | `github.com/ORG/repo` |
| `projects.<id>.type` | `spec-hub` o `code-repo` |
| `projects.<id>.specHub` | ID del spec-hub (solo para code-repo) |
| `projects.<id>.specsDir` | Directorio de specs (default: `documentacion/producto`) |
| `projects.<id>.team` | Roles del equipo (`frontend`, `backend`, `bff`, `db`, `qa`, `producto`) |
| `projects.<id>.visibility` | `public` (visible para todos) o `team` (restringido) |

### Automation de registro

El automation **A-REGISTER-PROJECT** (`documentacion/desarrollo/automations/A-REGISTER-PROJECT.md`) detecta spec-hubs nuevos y crea un PR de registro en `ORG/sdd-config` automáticamente.

### Scripts de validación (L4)

| Script | Qué valida |
|--------|------------|
| `tools/validate-registry.mjs` | `registry.json` válido: IDs únicos, tipos correctos, referencias specHub válidas, roles consistentes |

## Adopción en repos existentes

El starter no solo sirve para proyectos nuevos. Un repo con código legacy puede adoptar SDD incrementalmente en tres fases (ver ADR 004):

| Fase | Qué se activa | CI gate | Tiempo típico |
|------|---------------|---------|---------------|
| **Mínima** | Rules, tools, `SPEC_PIN`, matriz inicial, `este_proyecto/` | Ninguno | ~1 hora |
| **Intermedia** | `comunicacion-*/`, backlog importado, CI suave (`validate-ids` sin `--strict`) | `validate-ids` | ~1 día |
| **Completa** | CI estricto (`validate-matriz --strict`, `validate-version-header`), automations, `producto/` local | Los 3 scripts | ~1 sprint |

**Playbook paso a paso:** [`documentacion/desarrollo/adopcion/README.md`](documentacion/desarrollo/adopcion/README.md) cubre tres escenarios:

- Repo nuevo (el caso base)
- Repo existente standalone (sin ecosistema)
- Repo existente que se suma a ecosistema preexistente (el más completo)

**Principio rector: no rewrite.** SDD se agrega al repo sin reestructurar código existente. El backlog viejo se importa a formato inbox; el CI existente se mantiene.

## MCP de specs

Servidor local **`sdd-specs`** en [`tools/mcp-specs/`](tools/mcp-specs/):

| Tool | Uso |
|------|-----|
| `get_requirement` | `SRS-RQF-*` / `SRS-RQNF-*` / `SRS-RN-*` |
| `get_glossary_term` | Termino en glosario |
| `list_pending_integrations` | Filas `INT-*` por servicio/estado |
| `get_contract` | `API-*` en contrato |
| `get_traceability_row` | Filas de `matriz-trazabilidad.md` por ID |

Tras el install: `.cursor/mcp.json` + Cursor -> Settings -> MCP en verde. Smoke: `npm run smoke` dentro de `tools/mcp-specs/` (con `SDD_DOCS_ROOT` apuntando a tu `documentacion/`). `SPEC_PIN` en raiz gobierna que version de specs consulta el MCP.

## Origen

Derivado del proceso de `tas-2-fe` / `documentacion_tas_2026`. Ver ese repo para un caso real lleno; este starter es el molde vacio.

## Evolucion reciente

| EVO | Fecha | Cambio |
|-----|-------|--------|
| [Enterprise gaps blueprint](documentacion/desarrollo/evolucion/EVO-2026-08-05-enterprise-gaps-blueprint.md) | 2026-08-05 | ADRs 001-003, CI L4, contratos por boundary, backlog Enterprise, catalogo automations |
| Doc-viewer como paquete | 2026-08-07 | ADR 008: `@sdd/doc-viewer` extraido del portal. Adaptadores GitHub + filesystem. Componentes React reusables en portal, Peritando y terceros. |
