# A-NOTIFY-CONSUMERS — Notificar consumidores de nueva version de specs

- **Trigger:** deploy exitoso de A-DEPLOY-DOCS (o push de tag `specs-v*`)
- **Nivel:** L3 (notificacion post-hoc; no es gate)
- **Cierra huecos:** H-HUB (packaging multi-repo)

## Proposito

Cuando el spec-hub publica una nueva version (`specs-vX.Y.Z`), esta automation:

1. Lee `este_proyecto/mapa-repos.md` del spec-hub para identificar todos los repos del ecosistema.
2. Para cada repo que pinnea una version anterior (`SPEC_PIN != X.Y.Z`):
   - Crea un issue o comenta en un PR existente avisando: "spec-hub publico vX.Y.Z; evalua migrar SPEC_PIN".
3. Incluye un diff resumido de cambios entre la version anterior y la nueva (que IDs se agregaron, modificaron o removieron).

## Accion esperada

```
## Spec-hub v0.4.0 disponible

El spec-hub publico `specs-v0.4.0`. Este repo pinnea v0.3.0.

Cambios en v0.4.0:
- + SRS-RQF-042, SRS-RQF-043 (nuevos requisitos)
- + API-008 (nuevo endpoint en CONTRATO-BFF)
- ~ SRS-RQF-007 (criterio de verificacion ampliado)

Acciones sugeridas:
1. Evaluar impacto en este repo.
2. Actualizar codigo si es necesario.
3. Bump SPEC_PIN a 0.4.0.
4. Registrar migracion en este_proyecto/migracion-specs-v0.3.0-a-v0.4.0.md.
```

## Alcance

- Solo repos listados en `este_proyecto/mapa-repos.md` del spec-hub.
- Solo notifica versiones diferentes a la publicada; no spamea si ya estan al dia.
- El diff de IDs se obtiene comparando `ids.json` de la version anterior vs la nueva.

## Configuracion sugerida en dashboard

- Repo: spec-hub
- Event: `deployment_status` (success) o `push` (tag `specs-v*`)
- Action: leer `este_proyecto/mapa-repos.md` → para cada repo → crear issue o comentar
- Threshold: solo notificar si `SPEC_PIN` del consumidor < version publicada
