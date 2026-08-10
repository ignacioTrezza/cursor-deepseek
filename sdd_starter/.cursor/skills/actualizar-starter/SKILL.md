---
name: actualizar-starter
description: >-
  Actualiza un proyecto SDD a una versión más nueva del starter.
  Usa tools/upgrade-sdd.mjs con clasificación safe overlay / merge candidate / no touch.
  Usar cuando sale una nueva versión del starter o el usuario pide actualizar.
---

# Actualizar starter SDD

## Cuándo

- Sale una nueva version del starter (nuevo `CHANGELOG.md`).
- El usuario pide "actualizar el starter" o "upgrade sdd".
- Un agente detecta que `.sdd-version` está desactualizado.
- Se necesita migrar rules, skills, tools o CI scripts a una version mas nueva.

## Paths

- Version actual: `.sdd-version` (raiz del proyecto)
- Changelog del starter: `CHANGELOG.md` (en la copia del starter target)
- Script de upgrade: `tools/upgrade-sdd.mjs`
- EVO de estrategia: `documentacion/desarrollo/evolucion/EVO-2026-08-05-upgrade-strategy.md`
- Rule relacionada: `.cursor/rules/sdd-mantener-actualizado.mdc`

## Categorias de cambio

| Categoria | Que incluye | Comportamiento |
|-----------|-------------|----------------|
| **Safe overlay** | `.cursor/`, `tools/mcp-specs/`, `tools/validate-*.mjs` | Sobrescribe automatico con backup `.bak` |
| **Merge candidate** | `PROCESO-DESARROLLO.md`, `AGENTES.md`, `backlog/`, `adopcion/`, `automations/`, plantillas | Muestra diff y pide confirmacion |
| **No touch** | `producto/`, `insumos/`, `evolucion/`, `este_proyecto/`, `comunicacion-*/`, `SPEC_PIN` | Nunca se toca |

## Pasos

1. Verificar `.sdd-version` actual. Si no existe, preguntar al usuario si quiere inicializar con `--init` (asume `0.1.0` como base).
2. Preguntar a que version quiere actualizar (`.sdd-version` target).
3. Obtener o pedir la ruta a una copia fresca del starter en esa version target (`--source`).
4. Ejecutar `node tools/upgrade-sdd.mjs --source <ruta> --to <version> --dry-run` para previsualizar.
5. Mostrar resumen al usuario: cuantos safe overlays, cuantos merge candidates.
6. Si el usuario confirma, ejecutar sin `--dry-run`.
7. Los safe overlays se aplican automaticamente.
8. Para cada merge candidate, mostrar diff y preguntar si sobrescribir o skip.
9. Al finalizar, `.sdd-version` se actualiza automaticamente.
10. Sugerir `git diff` para revisar cambios antes de commitear.

### Modo guiado (proyecto sin versionado previo)

Si el proyecto no tiene `.sdd-version`:

1. Preguntar si es un proyecto creado con el starter (si/ no/ no se).
2. Si es "si" o "no se": asumir `0.1.0` como base y usar `--init` para crear `.sdd-version`.
3. Si es "no" (adopcion manual): usar `--init --guided` para revision archivo por archivo:
   - El script escanea la copia del starter y para CADA archivo (safe y merge) muestra diff y pregunta.
   - Al final crea `.sdd-version` con la version del starter target.
4. Continuar con el flujo normal desde el paso 3.

## No hacer

- Ejecutar el upgrade sin `--dry-run` previo.
- Tocar archivos en `producto/`, `insumos/`, `evolucion/`, `este_proyecto/` ni `comunicacion-*/`.
- Sobrescribir merge candidates sin confirmacion explicita del usuario.
- Inventar una version de `.sdd-version` si el proyecto nunca uso el starter.
