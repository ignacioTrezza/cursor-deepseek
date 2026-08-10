# A-PR-DoD — PR Definition of Done check

- **Trigger:** PR opened, PR synchronize (push)
- **Nivel:** L3 (opinativo — comenta, no bloquea)
- **Cierra huecos:** H-OBL (olvidos DoD), H-VER (versionado)

## Propósito

Al abrir o actualizar un PR, analiza el diff en busca de cambios de comportamiento y verifica que se cumplan los criterios del DoD:

1. IDs `SRS-*` / `API-*` referenciados en el código → ¿tienen fila en `matriz-trazabilidad.md`?
2. ¿El PR cambia `producto/` sin bump de Version?
3. ¿Cambia comportamiento sin un EVO del día?
4. ¿Cambia `comunicacion-*/` con INTs cerrados sin promover a contrato?

## Acción esperada

Comentar en el PR con un resumen de hallazgos:

```
## SDD DoD check

| Criterio | Estado |
|----------|--------|
| IDs con trazabilidad | OK (3/3 SRS) |
| Version bump | ⚠️ SRS.md modificado sin bump |
| EVO | ❌ Sin EVO para este cambio |
| INTs cerrados | OK |

Si necesitás ayuda: `/actualizar-matriz`, `/nuevo-evo`, `/promover-int-contrato`.
```

## Alcance

- **Paths de código:** `.ts`, `.tsx`, `.js`, `.jsx`, `.py`, `.go`, `.java`, `.sql`, `.pls`
- **Paths de doc:** `documentacion/producto/**`, `documentacion/desarrollo/comunicacion-*/**`
- **Ignorar:** `.cursor/**`, `.github/**`, `node_modules/**`, `backlog/**`

## Configuración sugerida en dashboard

- Repo: spec-hub o repo de código (según dónde se instancie el starter)
- Event: `pull_request.opened`, `pull_request.synchronize`
- Action: comment on PR
- Template: usar el formato de tabla arriba
