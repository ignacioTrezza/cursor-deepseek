# Agentes, reglas, skills y hooks — SDD Starter

> Gobierna el uso de IA asistida sin contradecir `PROCESO-DESARROLLO.md` ni la precedencia de `producto/`.

## Setup

1. Las rules `.mdc` en `.cursor/rules/` se activan al abrir el repo.
2. Node.js en PATH (hook H-01 + MCP + ingesta).
3. Verificar Cursor → Settings → Hooks → `postToolUse → route-inbox.js`.
4. MCP specs: `npm install` en `tools/mcp-specs/`; verificar Cursor → Settings → MCP → `sdd-specs` (verde). Config: `.cursor/mcp.json`.
5. Lectura recomendada: `PROCESO-DESARROLLO.md` → `producto/` → matriz → `backlog/`.
6. Commands: `.cursor/commands/` (paleta `/` en Cursor).
7. Skills: **`.cursor/skills/`** (ver inventario). Puntero legacy: `tools/skills/README.md`.
8. Instanciación: `node tools/bootstrap-sdd.mjs --svc <contraparte>`.

## Política obligatoria

1. Documentación antes que código cuando cambie comportamiento o contrato.
2. `producto/` manda sobre `desarrollo/`, cantera (`insumos/`) y canteras legacy.
3. Necesidades sin endpoint: `comunicacion-<servicio>/` con `INT-*`.
4. No inventar requisitos: citar PRD/SRS/contrato (salvo modo bootstrap con provenance).
5. Referencias por IDs estables (`FTE-*`, `SRS-*`, `INT-*`, …).
6. Lo específico del producto → `este_proyecto/` (no mezclar con el proceso genérico).

## Inventario

| ID | Artefacto | Estado | Notas |
|----|-----------|--------|-------|
| R-01a | `sdd-documentacion-maestra.mdc` | **Activa** | Globs `documentacion/**` |
| R-01b | `sdd-codigo-tras-doc.mdc` | **Activa** | Globs código |
| R-03 | `sdd-no-mock-sin-int.mdc` | **Activa** | Mocks/stubs con `INT-*` |
| R-04 | `sdd-backlog-inbox.mdc` | **Activa** | Inbox + tags |
| R-BOOTSTRAP | `sdd-bootstrap-cantera.mdc` | **Activa** | Globs `documentacion/insumos/**` |
| R-DoD | `sdd-proceso-dod.mdc` | **Activa** | `alwaysApply: true` — flujo 7 pasos + DoD + bootstrap |
| R-UPDATE | `sdd-mantener-actualizado.mdc` | **Activa** | Globs `.sdd-version`, `tools/**`, `.cursor/**` — recordatorio de upgrade |
| H-01 | `route-inbox.js` | **Activo** | Roles vía `backlog/routes.json` |
| S-DESTILAR | `.cursor/skills/destilar-fuentes/` | **Activa** | Cantera → producto |
| S-01 | `.cursor/skills/actualizar-trazabilidad/` | **Activa** | Matriz al cerrar requisitos |
| S-EVO | `.cursor/skills/nuevo-evo/` | **Activa** | Plantilla EVO |
| S-ADR | `.cursor/skills/nuevo-adr/` | **Activa** | Plantilla ADR |
| S-PROMOTE | `.cursor/skills/promover-int-contrato/` | **Activa** | INT → API |
| S-UPDATE | `.cursor/skills/actualizar-starter/` | **Activa** | Upgrade del starter vía `tools/upgrade-sdd.mjs` |
| Commands | `.cursor/commands/*` | **Activos** | `/nuevo-evo`, `/nuevo-adr`, `/nueva-int`, `/actualizar-matriz`, `/enrutar-inbox`, `/destilar-fuente`, `/actualizar-starter` |
| CLI | `tools/ingesta/` | **Activo** | Fuentes → `insumos/` + `FTE-*` |
| CLI | `tools/bootstrap-sdd.mjs` | **Activo** | Instanciación (comunicación, npm, checks) |
| CLI | `tools/upgrade-sdd.mjs` | **Activo** | Upgrade del starter (safe overlay / merge candidate / no touch) |
| CLI | `tools/validate-registry.mjs` | **Activo** | Validación de registry.json para doc-viewer |
| MCP | `tools/mcp-specs` (`sdd-specs`) | **Activo** | `get_requirement`, `get_glossary_term`, `list_pending_integrations`, `get_contract`, `get_traceability_row` |

## Vocabulario

| Término | Dónde |
|---------|--------|
| Regla | `.cursor/rules/*.mdc` |
| Skill | `.cursor/skills/<nombre>/SKILL.md` |
| Command | `.cursor/commands/*.md` |
| Hook | `.cursor/hooks.json` + scripts |
| MCP | `.cursor/mcp.json` → `tools/mcp-specs` |
| Subagent | Capacidades del producto Cursor; heredan rules del repo |

## Automations (contrato)

> **Qué son:** automatizaciones cloud de Cursor que corren sobre eventos del repo (PR opened, push, merge, cron).  
> **Dónde se crean:** dashboard Cursor (no en el repo).  
> **Dónde se documenta el contrato:** [`automations/`](./automations/).  
> Ver ADR 003 — Enforcement en cuatro capas.

### Catálogo

| ID | Automation | Trigger | Qué hace | Cierra hueco |
|----|-----------|---------|----------|--------------|
| A-PR-DoD | PR opened / pushed | Diff → IDs `SRS-*`/`API-*` tocados o rutas de código; comenta si falta fila matriz / EVO / Version bump | H-OBL, H-VER |
| A-PR-Check | checks / manageCheckRun | Check `sdd-dod` pending→fail/pass según scripts `tools/validate-*.mjs` | H-OBL → puente a L4 |
| A-MERGE-EVO | PR merged | Si cambió comportamiento y no hay EVO del día, comentario post-merge o issue de deuda | H-OBL |
| A-CRON-STALE | cron semanal | Lista filas inbox / `a_*` sin respuesta > N días; comenta en canal o deja reporte en `evolucion/` | H-BL |
| A-PUSH-HUB | push a `main` en paths `producto/**` | Verifica Changelog/Version; alerta si hub avanzó sin tag | H-VER, H-HUB |
| A-DEPLOY-DOCS | tag `specs-v*` creado | Build + deploy static site del spec-hub; expone `ids.json` por version | H-VER, H-HUB |
| A-NOTIFY-CONSUMERS | deploy exitoso (o tag `specs-v*`) | Notifica a repos del ecosistema que evaluen migrar SPEC_PIN | H-HUB |
| A-REGISTER-PROJECT | spec-hub nuevo (repo creado o primer `specs-v*`) | Crea PR en `ORG/sdd-config` con entry en `registry.json` | H-HUB |

### Creación

1. Leer el contrato completo en [`automations/README.md`](./automations/README.md) y el archivo `.md` de cada automation.
2. Crear la automation en dashboard Cursor apuntando al repo/spec-hub.
3. Probar con un PR de prueba.

> **Fuera de alcance del starter:** crear las automations en el dashboard. Este repo documenta el *qué* y el *contrato*; la creación en dashboard es paso de adopción.
