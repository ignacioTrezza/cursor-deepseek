# Changelog

Todas las versiones notables del SDD-starter. Versionado SemVer.

Las categorías de cambio guían el upgrade de proyectos derivados:

- **Safe overlay:** infraestructura compartida, no personalizable por proyecto. El upgrade CLI la sobrescribe automáticamente con backup (`.bak`).
- **Merge candidate:** plantillas de proceso que el proyecto puede haber modificado. El upgrade CLI muestra diff y pide confirmación.
- **No touch:** contenido específico de cada proyecto (producto, evolución, este_proyecto, comunicación). Nunca se toca en un upgrade.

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

