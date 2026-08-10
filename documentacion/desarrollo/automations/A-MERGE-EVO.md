# A-MERGE-EVO — Post-merge EVO reminder

- **Trigger:** PR merged
- **Nivel:** L3 (post-hoc — ya mergeó, pero deja deuda documentada)
- **Cierra huecos:** H-OBL (olvidos DoD)

## Propósito

Cuando un PR mergea a `main` y:

1. Cambió archivos de código (`.ts`, `.tsx`, etc.)
2. **No** incluye un archivo nuevo en `documentacion/desarrollo/evolucion/EVO-YYYY-MM-DD-*.md` con fecha del día

→ Deja un comentario en el PR mergeado o crea un issue de deuda recordando crear el EVO.

## Acción esperada

Comentario post-merge:

```
## Post-merge: ¿falta EVO?

Este PR introdujo cambios de comportamiento pero no se encontró un EVO del día
en `documentacion/desarrollo/evolucion/`.

Crear uno con: `/nuevo-evo` o el comando `nuevo-evo`.

Si el cambio es trivial (refactor sin cambio de comportamiento, fix de typo),
ignorar este aviso.
```

## Alcance

- Solo PRs mergeados a `main` o `master`
- Solo si el diff incluye archivos de código (no solo docs)
- Busca `EVO-YYYY-MM-DD-*.md` con fecha ≥ fecha del merge

## Configuración sugerida en dashboard

- Repo: spec-hub o repo de código
- Event: `pull_request.closed` (con `merged == true`)
- Action: comment on PR o create issue con label `deuda-sdd`
