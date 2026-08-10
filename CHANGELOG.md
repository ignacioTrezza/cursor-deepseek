# Changelog

Todas las versiones notables del SDD-starter. Versionado SemVer.

Las categorías de cambio guían el upgrade de proyectos derivados:

- **Safe overlay:** infraestructura compartida, no personalizable por proyecto. El upgrade CLI la sobrescribe automáticamente con backup (`.bak`).
- **Merge candidate:** plantillas de proceso que el proyecto puede haber modificado. El upgrade CLI muestra diff y pide confirmación.
- **No touch:** contenido específico de cada proyecto (producto, evolución, este_proyecto, comunicación). Nunca se toca en un upgrade.

---

## [0.4.1] — 2026-08-08

Upgrade masivo: itera sobre el registry.json del portal y actualiza todos los proyectos registrados, creando PRs individuales.

### Safe overlay

| Archivo | Descripcion |
|---------|-------------|
| `tools/upgrade-all.mjs` | Nueva herramienta: upgrade masivo desde registry. Lee registry.json, clona cada proyecto, ejecuta `upgrade-sdd.mjs --yes`, commitea, pushea rama y crea PR via `gh pr create` |
| `documentacion/desarrollo/adr/007-orquestacion-multi-proyecto.md` | Seccion Evolucion actualizada con v0.4.1 |
| `documentacion/desarrollo/evolucion/EVO-2026-08-08-v0.4.1-upgrade-masivo.md` | EVO v0.4.1: upgrade masivo desde registry |
| `.sdd-version` | Bump 0.4.0 → 0.4.1 |

### Merge candidate

| Archivo | Descripcion |
|---------|-------------|
| `CHANGELOG.md` | Entrada [0.4.1] agregada |

### No touch

| Archivo | Descripcion |
|---------|-------------|
| (ninguno) | |

---

## [0.4.0] — 2026-08-08

Orquestacion multi-proyecto: bootstrap de ecosistemas completos via manifiesto declarativo.

### Safe overlay

| Archivo | Descripcion |
|---------|-------------|
| `tools/orchestrate-multi.mjs` | Nueva herramienta: orquestador multi-proyecto que lee `sdd-multi.json`, genera scripts `gh repo create`, invoca `bootstrap-sdd.mjs` por proyecto, crea `comunicacion-<label>/` entre pares, genera entries de `registry.json`, y opcionalmente crea PR en el portal |
| `sdd-multi.template.json` | Plantilla de manifiesto con ecosistema de ejemplo (spec-hub + frontend + backend + comunicaciones) |
| `documentacion/desarrollo/adr/007-orquestacion-multi-proyecto.md` | ADR-007: disenia el manifiesto y la herramienta, establece el `registry.json` como catalogo unico |
| `documentacion/desarrollo/adr/README.md` | Indice actualizado con ADR-007 |
| `documentacion/desarrollo/evolucion/EVO-2026-08-08-v0.4.0-orquestacion-multi.md` | EVO v0.4.0: orquestacion multi-proyecto y pendiente v0.4.1 (upgrade masivo) |
| `.sdd-version` | Bump 0.3.0 → 0.4.0 |

### Merge candidate

| Archivo | Descripcion |
|---------|-------------|
| `CHANGELOG.md` | Entrada [0.4.0] agregada |

### No touch

| Archivo | Descripcion |
|---------|-------------|
| (ninguno) | |

---

## [0.3.0] — 2026-08-08

Hardening de arquitectura: proteccion de seeds, clarificacion Doc-Viewer, y documentacion de la leccion v0.2.1.

### Safe overlay

| Archivo | Descripcion |
|---------|-------------|
| `.cursor/rules/sdd-seed-proteccion.mdc` | Nueva regla alwaysApply: proteccion del starter seed (identica en espiritu a la del portal seed) |
| `documentacion/desarrollo/adr/006-seed-protection-no-extraction.md` | ADR-006: formaliza indivisibilidad Doc-Viewer/Portal, FAQ de arquitectura SDD |
| `documentacion/desarrollo/adr/ADR-005-doc-viewer-portal.md` | ADR-005: seccion Evolucion actualizada con intento de extraccion v0.2.1 |
| `documentacion/desarrollo/adr/README.md` | Indice actualizado con ADR-005 y ADR-006 |
| `documentacion/desarrollo/evolucion/EVO-2026-08-08-v0.3.0-architecture-hardening.md` | EVO v0.3.0: hardening y pendiente v0.4.0 (orquestacion multi-proyecto) |
| `.sdd-version` | Bump 0.2.1 → 0.3.0 |

### Merge candidate

| Archivo | Descripcion |
|---------|-------------|
| (ninguno) | |

### No touch

| Archivo | Descripcion |
|---------|-------------|
| (ninguno) | |

---

## [0.2.1] — 2026-08-07

Mantenimiento: bump de version y actualizacion de README.

### Safe overlay

| Archivo | Descripcion |
|---------|-------------|
| `README.md` | Tabla de ADRs actualizada, evolucion reciente |
| `.sdd-version` | Bump 0.2.0 → 0.2.1 |

---

## [0.2.0] — 2026-08-07

### Safe overlay

| Archivo | Descripción |
|---------|-------------|
| `.cursor/skills/actualizar-portal/SKILL.md` | Skill: actualizar portal desde seed |
| `.cursor/rules/sdd-portal-upgrade.mdc` | Regla: mantener portal actualizado |
| `tools/upgrade-portal.mjs` | CLI de upgrade versionado para el SDD Portal |

### No touch

| Archivo | Descripción |
|---------|-------------|
| `doc-viewer.config.json` | Configuración del doc-viewer integrado al SDD Portal. Define docsRoot, patrones de IDs cliqueables, branding, capturas y hints del explorador. Específico de cada proyecto, no se pisa en upgrades. |

---

## [0.1.0] — 2026-08-05

Versión inicial del starter. Extraída del proceso TAS 2026 y generalizada.

### Safe overlay

| Archivo | Descripción |
|---------|-------------|
| `.cursor/rules/sdd-proceso-dod.mdc` | Regla alwaysApply: flujo y DoD |
| `.cursor/rules/sdd-documentacion-maestra.mdc` | Precedencia documental y API |
| `.cursor/rules/sdd-codigo-tras-doc.mdc` | Documentar antes de codificar |
| `.cursor/rules/sdd-no-mock-sin-int.mdc` | No mock sin INT |
| `.cursor/rules/sdd-backlog-inbox.mdc` | Gestión de inbox multi-rol |
| `.cursor/rules/sdd-bootstrap-cantera.mdc` | Bootstrap desde cantera |
| `.cursor/rules/README.md` | Índice de rules |
| `.cursor/skills/actualizar-trazabilidad/SKILL.md` | Skill: actualizar trazabilidad |
| `.cursor/skills/destilar-fuentes/SKILL.md` | Skill: destilar fuentes |
| `.cursor/skills/nuevo-adr/SKILL.md` | Skill: nuevo ADR |
| `.cursor/skills/nuevo-evo/SKILL.md` | Skill: nuevo EVO |
| `.cursor/skills/promover-int-contrato/SKILL.md` | Skill: promover INT a contrato |
| `.cursor/commands/destilar-fuente.md` | Command: /destilar-fuente |
| `.cursor/commands/enrutar-inbox.md` | Command: /enrutar-inbox |
| `.cursor/commands/actualizar-matriz.md` | Command: /actualizar-matriz |
| `.cursor/commands/nuevo-evo.md` | Command: /nuevo-evo |
| `.cursor/commands/nuevo-adr.md` | Command: /nuevo-adr |
| `.cursor/commands/nueva-int.md` | Command: /nueva-int |
| `.cursor/hooks.json` | Hook H-01: route-inbox |
| `.cursor/hooks/route-inbox.js` | Script del hook |
| `.cursor/mcp.json` | Config MCP sdd-specs |
| `tools/mcp-specs/` | Servidor MCP (src, package.json) |
| `tools/validate-ids.mjs` | CI L4: IDs huérfanos |
| `tools/validate-matriz.mjs` | CI L4: trazabilidad |
| `tools/validate-version-header.mjs` | CI L4: SemVer y bump |
| `tools/bootstrap-sdd.mjs` | Bootstrap de instanciación |
| `tools/ingesta/` | Ingesta de fuentes crudas |

### Merge candidate

| Archivo | Descripción |
|---------|-------------|
| `documentacion/desarrollo/PROCESO-DESARROLLO.md` | Flujo de trabajo |
| `documentacion/desarrollo/AGENTES.md` | Política de agentes IA |
| `documentacion/desarrollo/backlog/routes.json` | Roles y rutas de backlog |
| `documentacion/desarrollo/backlog/README.md` | Convenciones de backlog |
| `documentacion/desarrollo/adopcion/README.md` | Playbook de adopción incremental |
| `documentacion/desarrollo/automations/README.md` | Catálogo de automations |
| `documentacion/desarrollo/convencion-ids-y-versionado.md` | IDs y SemVer |
| `documentacion/desarrollo/matriz-trazabilidad.md` | Matriz SRS↔API↔módulo |
| `documentacion/desarrollo/test_set/README.md` | Insumos de prueba |
| `documentacion/desarrollo/comunicacion/_plantilla/` | Plantilla de comunicación |
| `documentacion/desarrollo/adr/000-plantilla-adr.md` | Plantilla ADR |
| `documentacion/desarrollo/evolucion/plantilla-cambio.md` | Plantilla EVO |

### No touch

| Archivo | Descripción |
|---------|-------------|
| `documentacion/producto/` | Contenido específico (SRS, PRD, glosario, contratos) |
| `documentacion/insumos/` | Fuentes FTE-* del proyecto |
| `documentacion/desarrollo/evolucion/EVO-*` | Evoluciones del proyecto |
| `documentacion/desarrollo/este_proyecto/` | Específico del proyecto |%%  |
| `documentacion/desarrollo/comunicacion-*/` | Comunicación con contrapartes |
| `SPEC_PIN` | Versión de specs del proyecto |
| `.github/workflows/sdd-dod.yml` | CI del proyecto (puede tener ajustes locales) |

