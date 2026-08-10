# A-REGISTER-PROJECT — Registrar proyecto en doc-viewer

- **Trigger:** spec-hub creado (nuevo repo o primer `specs-v*` tag)
- **Nivel:** L3 (automatización cloud; no bloquea merge)
- **Cierra huecos:** H-HUB (registro multi-proyecto)

## Propósito

Cuando un equipo crea un spec-hub nuevo con SDD, esta automation lo registra en el doc-viewer enterprise para que sus specs sean visibles en `docs.mi-org.com/{eco}/{proyecto}/`.

## Acción esperada

1. Detecta un nuevo spec-hub (repo con `SPEC_PIN`, `.sdd-version`, y `documentacion/producto/`).
2. Identifica el ecosistema al que pertenece (por convención de nombres o tag en el repo).
3. Crea un PR en `ORG/sdd-config` agregando el proyecto a `registry.json`:

   ```json
   {
     "repo": "github.com/ORG/nuevo-spec-hub",
     "type": "spec-hub",
     "specsDir": "documentacion/producto",
     "team": ["frontend", "backend"],
     "rules": {
       "enforcements": ["L4"],
       "automations": ["A-PR-DoD", "A-DEPLOY-DOCS"]
     },
     "visibility": "team"
   }
   ```

4. Valida el PR con `npx tools/validate-registry.mjs` (desde `ORG/sdd-config`).
5. Si la validación pasa, asigna el PR al equipo del ecosistema para revisión.
6. Comenta en el PR del spec-hub con la URL de preview del doc-viewer.

## PR de registro esperado

```
## Registrar spec-hub "mi-proyecto"

- Ecosistema: mi-eco
- Tipo: spec-hub
- Equipo: frontend, backend
- SpecsDir: documentacion/producto

Validación: OK (npx tools/validate-registry.mjs)
```

## Alcance

- Solo repos que contienen `SPEC_PIN` y `.sdd-version`.
- El repositorio `ORG/sdd-config` debe existir con `registry.json` y `tools/validate-registry.mjs`.
- No registra automáticamente: crea PR para revisión humana.

## Configuración sugerida en dashboard

- Event: `repository.created` o `push` (primer tag `specs-v*`)
- Acción:
  1. Verificar que el repo tiene `SPEC_PIN`, `.sdd-version`, y `documentacion/producto/`.
  2. Clonar `ORG/sdd-config`.
  3. Agregar entry a `registry.json` según template.
  4. Ejecutar `node tools/validate-registry.mjs`.
  5. Crear PR en `ORG/sdd-config` con título `[registry] Agregar {proyecto-id}`.
- Asignar PR al equipo del ecosistema.
