---
name: destilar-fuentes
description: >-
  Destila fuentes FTE-* de documentacion/insumos/ hacia producto/ (glosario,
  PRD, SRS) con provenance citado/inferido/supuesto y EVO de destilado.
  Usar en arranque en frío o cuando el usuario pide armar documentación desde
  cantera / insumos / PPT / Word / MD crudos.
---

# Destilar fuentes (cantera → producto)

## Cuándo

- `producto/` está vacío o en TODO y hay `FTE-*` en `documentacion/insumos/`.
- El usuario pide “armar SRS/PRD desde fuentes”, “destilar”, “bootstrap de producto”.
- Command `/destilar-fuente`.

## Paths

- Índice: `documentacion/insumos/INDICE-FUENTES.md`
- Fuentes: `documentacion/insumos/fte-NNN-*.md`
- Destino: `documentacion/producto/GLOSARIO-DOMINIO.md`, `PRD.md`, `SRS.md`
- Preguntas: `documentacion/desarrollo/backlog/producto/a_producto.md`
- EVO: `documentacion/desarrollo/evolucion/plantilla-destilado.md`
- IDs: `documentacion/desarrollo/convencion-ids-y-versionado.md`
- Rule: `.cursor/rules/sdd-bootstrap-cantera.mdc`

## Pasadas (en orden)

1. **Glosario** — términos y entidades; columna **Fuente** = `FTE-*`.
2. **PRD** (si el proyecto usa capa de negocio) — actores, `PRD-FLOW-*`, `PRD-ITEM-*`, `RN-P-*` + Fuente.
3. **SRS** — `SRS-RQF-*` / `SRS-RQNF-*` / `SRS-RN-*` verificables + Fuente.
4. **Huecos / contradicciones** → filas en `a_producto.md` (no resolver inventando).
5. **EVO** de la tanda con `plantilla-destilado.md` (transcripción → contraste → promoción).

## Provenance (obligatorio por ítem)

| Marca | Significado |
|-------|-------------|
| **citado** | Texto de la fuente lo respalda de forma directa |
| **inferido** | Se deduce de varias fuentes o del contexto |
| **supuesto** | Lo propuso el agente; **no** promover a FINAL sin fila en `a_producto` o OK del operador |

## No hacer

- Inventar `API-*` / endpoints en `CONTRATO-API.md` (usar `INT-*`).
- Borrar o reescribir la cantera como si fuera el SRS.
- Saltar el EVO cuando se promueve una tanda relevante.
- Implementar código sobre un SRS aún vacío.
