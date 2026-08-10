# Reglas de Cursor — SDD Starter

Las **reglas del proyecto** viven aquí como `.mdc` (Markdown con frontmatter). Cursor las aplica según `description`, `globs` y opcionalmente `alwaysApply`.

## Reglas versionadas

| Archivo | Cuándo aplica |
|---------|----------------|
| [`sdd-proceso-dod.mdc`](./sdd-proceso-dod.mdc) | **Siempre** (`alwaysApply`) — flujo 7 pasos + DoD + bootstrap |
| [`sdd-documentacion-maestra.mdc`](./sdd-documentacion-maestra.mdc) | Al trabajar en `documentacion/**` |
| [`sdd-bootstrap-cantera.mdc`](./sdd-bootstrap-cantera.mdc) | Al trabajar en `documentacion/insumos/**` |
| [`sdd-codigo-tras-doc.mdc`](./sdd-codigo-tras-doc.mdc) | Al trabajar en código fuente (`src/**`, `apps/**`, `services/**`, …) |
| [`sdd-no-mock-sin-int.mdc`](./sdd-no-mock-sin-int.mdc) | Al trabajar en código (`src/**`, `apps/**`, `services/**`) — mocks con `INT-*` |
| [`sdd-backlog-inbox.mdc`](./sdd-backlog-inbox.mdc) | Al trabajar en `documentacion/desarrollo/backlog/**` |

## Hooks

| ID | Archivo | Evento | Qué hace |
|----|---------|--------|----------|
| H-01 | `.cursor/hooks/route-inbox.js` | `postToolUse` (Write / StrReplace) | Enruta filas de `_inbox.md` según `backlog/routes.json` |

**Requisito:** Node.js en PATH. Si falta, el hook falla en silencio; usá el command `/enrutar-inbox`.

## Commands

Ver [`.cursor/commands/`](../commands/): `/nuevo-evo`, `/nuevo-adr`, `/nueva-int`, `/actualizar-matriz`, `/enrutar-inbox`, `/destilar-fuente`.

## Skills

Ver [`.cursor/skills/`](../skills/) y `documentacion/desarrollo/AGENTES.md`. Puntero legacy: `tools/skills/README.md`.

## Convención de cada `.mdc`

```yaml
---
description: Una frase clara
globs:
  - "ruta/desde/raiz/**"
alwaysApply: false
---
```

Usar `alwaysApply: true` solo para normas realmente universales (R-DoD).

## Mapa de precedencia

```
documentacion/producto/     → FUENTE DE VERDAD (SRS, glosario, contratos)
documentacion/insumos/      → cantera FTE-* (no FINAL)
documentacion/desarrollo/   → trabajo en curso (proceso, matriz, ADR, comunicación)
  este_proyecto/            → único de este producto (el starter la ships vacía)
código (src/, apps/, …)     → implementación guiada por producto/
```

## MCP

Servidor `sdd-specs`: ver [`tools/mcp-specs/README.md`](../../tools/mcp-specs/README.md) y [`.cursor/mcp.json`](../mcp.json).
