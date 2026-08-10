# A-DEPLOY-DOCS — Deploy static site on spec-hub tag

- **Trigger:** tag `specs-v*` creado y pusheado
- **Nivel:** L3 (dispara deploy; no es gate bloqueante)
- **Cierra huecos:** H-VER (versionado), H-HUB (packaging multi-repo)

## Proposito

Cuando el spec-hub publica una nueva version via tag `specs-vX.Y.Z`, esta automation:

1. Clona el doc-viewer companion (app aparte, ver ADR 002).
2. Ejecuta el build static site desde `producto/` del tag.
3. Genera `ids.json` con todos los IDs validos en esa version.
4. Deploya a GitHub Pages / Vercel en `docs.ecosistema.com/vX.Y.Z/`.
5. Verifica que `ids.json` sea accesible via HTTP.

## Accion esperada

```
## Deploy docs — specs-v0.3.0

Build: OK (12 archivos MD, 47 IDs)
Deploy: docs.ecosistema.com/v0.3.0/
Smoke: ids.json → 47 IDs OK
```

Si falla el deploy, comenta en el commit del tag con el error.

## Alcance

- Solo tags que matchean `specs-v*`.
- El doc-viewer es companion externo; el starter no lo incluye (ADR 002).
- El workflow de deploy vive como patron en `.github/workflows/deploy-docs.yml`.

## Configuracion sugerida en dashboard

- Repo: spec-hub
- Event: `push` (tag `specs-v*`)
- Action: ejecutar build script del doc-viewer → deploy a Pages/Vercel
- Smoke: `curl -s docs.ecosistema.com/v$(cat SPEC_PIN)/ids.json | jq length`
