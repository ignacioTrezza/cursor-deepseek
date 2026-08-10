# Destilar fuente (cantera → producto)

Seguí la skill **destilar-fuentes** (`.cursor/skills/destilar-fuentes/SKILL.md`).

## Entrada

El operador indica uno o más `FTE-*` (o “tanda completa” del índice).

## Pasos mínimos

1. Leer `documentacion/insumos/INDICE-FUENTES.md` y el/los `fte-*.md`.
2. Pasada 1: glosario → `producto/GLOSARIO-DOMINIO.md` (columna Fuente = `FTE-*`).
3. Pasada 2: actores / flujos → `producto/PRD.md` si aplica.
4. Pasada 3: requisitos verificables → `producto/SRS.md`.
5. Huecos / contradicciones → `desarrollo/backlog/producto/a_producto.md`.
6. Crear EVO con `desarrollo/evolucion/plantilla-destilado.md`.
7. Marcar cada ítem **citado** | **inferido** | **supuesto**. No inventar `API-*`.

Si `producto/` está vacío (TODO) y hay cantera, esto va **antes** del flujo de 7 pasos del DoD.
