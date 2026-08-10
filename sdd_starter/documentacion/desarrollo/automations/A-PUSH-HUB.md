# A-PUSH-HUB — Push hub version alert

- **Trigger:** push a `main` (o `master`) en paths `documentacion/producto/**`
- **Nivel:** L3 (alerta)
- **Cierra huecos:** H-VER (versionado), H-HUB (packaging multi-repo)

## Propósito

Cuando se pushea a `main` con cambios en `producto/`, verifica:

1. ¿Los archivos modificados tienen bump de Version?
2. ¿Existe un tag git `specs-vX.Y.Z` correspondiente a la nueva versión?
3. ¿El Changelog refleja el cambio?

Si algo falta, comenta en el commit o crea un issue.

## Acción esperada

```
## Push hub alert

Cambios en `producto/` detectados en push a main:

| Archivo | Version | Bump | Tag |
|---------|---------|------|-----|
| SRS.md | 0.2.0 | OK (0.1.0 → 0.2.0) | ❌ Falta tag `specs-v0.2.0` |
| CONTRATO-BFF.md | 0.1.0 | Sin cambios | — |

Acciones pendientes:
- Crear tag: `git tag specs-v0.2.0 && git push --tags`
```

## Configuración sugerida en dashboard

- Repo: spec-hub
- Event: `push` (branches: `main`, `master`)
- Path filter: `documentacion/producto/**`
- Action: comment on commit o create issue con label `versionado`
