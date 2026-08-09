# ADR-007: Orquestacion multi-proyecto via manifiesto declarativo

**Fecha:** 2026-08-08
**Estado:** Aceptado
**Decisores:** Ignacio

---

## Contexto

El `bootstrap-sdd.mjs` actual bootstrapea UN proyecto individual por invocacion. Para ecosistemas multi-proyecto (ej. `meli-front` + `meli-back` + `meli-spec-hub`), el operador debe ejecutar el bootstrap manualmente para cada proyecto, crear las carpetas `comunicacion-<servicio>/` a mano, y registrar cada proyecto en el `registry.json` del portal editando el JSON directamente.

Esto es propenso a errores (IDs inconsistentes entre proyectos, comunicaciones faltantes, registry desactualizado) y no escala cuando el ecosistema crece a 4-5 proyectos.

## Decision

Crear una herramienta `orchestrate-multi.mjs` que orqueste el bootstrap de N proyectos a partir de un **manifiesto declarativo** `sdd-multi.json`.

### Estructura del manifiesto

```jsonc
{
  "ecosystem": {
    "id": "meli",                              // ID corto del ecosistema
    "name": "MELI — Plataforma de ecommerce"   // Nombre descriptivo
  },
  "projects": [
    {
      "id": "meli-spec-hub",                   // ID unico del proyecto
      "repo": "github.com/ORG/meli-spec-hub",
      "type": "spec-hub",
      "specsDir": "documentacion/producto",
      "team": ["frontend", "backend", "producto"],
      "ci": {
        "enforcements": ["L4"],
        "automations": ["A-PR-DoD", "A-DEPLOY-DOCS"]
      }
    },
    {
      "id": "meli-front",
      "repo": "github.com/ORG/meli-front",
      "type": "code-repo",
      "specHub": "meli-spec-hub",              // Debe existir en projects[]
      "team": ["frontend"],
      "visibility": "team"
    },
    {
      "id": "meli-back",
      "repo": "github.com/ORG/meli-back",
      "type": "code-repo",
      "specHub": "meli-spec-hub",
      "team": ["backend", "db"],
      "visibility": "team"
    }
  ],
  "communications": [
    {
      "from": "meli-front",
      "to": "meli-back",
      "label": "backend"                       // → comunicacion-backend/ en meli-front
    }                                          //   y comunicacion-frontend/ en meli-back
  ],
  "portal": {
    "registryRepo": "github.com/ORG/sdd-portal",
    "autoRegister": false                      // true → intenta PR al registry.json
  }
}
```

### Por que un manifiesto declarativo

1. **Auditable:** un solo archivo describe todo el ecosistema. Facil de versionar, revisar y compartir.
2. **Reutilizable:** el mismo manifiesto sirve para bootstrap inicial, agregar un proyecto nuevo, o regenerar comunicaciones.
3. **Validable:** schema rigido que el orquestador chequea antes de tocar nada (IDs unicos, specHub existente, labels validos).
4. **Componible:** separa la descripcion del "que" (manifiesto) del "como" (orquestador). Si maniana queremos hacer upgrade masivo, el mismo manifiesto/registry es el insumo.

### Que NO hace el orquestador

- **No crea repos en GitHub automaticamente.** Genera un script bash con `gh repo create` que el operador revisa y ejecuta manualmente.
- **No hace deploy.** El deploy lo manejan los CI/CD workflows que ya vienen con el starter (`deploy-docs.yml`, `sdd-dod.yml`).
- **No inicializa contenido de producto/.** Eso es responsabilidad del equipo al hacer bootstrap individual (destilar fuentes, completar SRS/PRD).

### Relacion con bootstrap-sdd.mjs

El orquestador **invoca** `bootstrap-sdd.mjs` por cada proyecto con los `--svc` calculados desde `communications[]`. No duplica logica de bootstrap; la compone.

```
orchestrate-multi.mjs
  ├── Valida sdd-multi.json
  ├── Por cada proyecto:
  │     ├── Clona repo / verifica directorio local
  │     ├── Copia starter seed (como bootstrap-sdd lo haria)
  │     └── Invoca bootstrap-sdd.mjs --svc <label1> --svc <label2>
  ├── Crea comunicacion-<label>/ bidireccional
  └── Genera entry de registry.json
```

### El registry.json como catalogo unico

El `registry.json` del portal (`sdd-portal_seed/public/registry.json`) es el catalogo unico de proyectos SDD. El orquestador genera las entries de registry que se insertan en el ecosistema correspondiente.

Si `autoRegister: true` y el portal esta accesible localmente, el orquestador crea un PR contra el repo del portal con el registry actualizado. Si el portal no esta local, imprime el fragmento JSON para copia manual.

Este mismo catalogo sera el insumo del upgrade masivo en v0.4.1: una skill `actualizar-todos` que itera sobre el `registry.json` y ejecuta `upgrade-sdd.mjs` en cada proyecto, creando PRs por proyecto.

### CI/CD por tipo de proyecto

El orquestador no modifica workflows existentes. Solo verifica que esten presentes:

| Tipo | Workflow esperado | Que hace |
|------|-------------------|----------|
| `spec-hub` | `deploy-docs.yml` | Pushea specs al portal via tag `specs-v*` |
| `code-repo` | `sdd-dod.yml` | Valida IDs, trazabilidad y versionado en PRs |

Si falta alguno, lo reporta como advertencia.

## Consecuencias

### Positivas

- Un solo comando bootstrap un ecosistema completo de 3+ proyectos.
- El manifiesto `sdd-multi.json` es la fuente de verdad del ecosistema, versionable y revisable.
- Las comunicaciones entre pares se crean automaticamente, sin errores de omision.
- El `registry.json` del portal queda consistente con los proyectos creados.

### Negativas / trade-offs

- Agrega una capa de abstraccion (manifiesto) que el operador debe aprender.
- La validacion del manifiesto no cubre errores de naming en GitHub (ej. repo que ya existe con otro nombre).
- El `autoRegister: true` requiere `gh` CLI y token con permisos de PR. Si falla, el operador debe registrar manualmente.

## Alternativas evaluadas

- **Flags CLI en vez de manifiesto.** Rechazado: no escala a 3+ proyectos, dificil de auditar, propenso a typos.
- **Extender bootstrap-sdd.mjs con modo multi.** Rechazado: mezclaria dos responsabilidades distintas (bootstrap individual vs orquestacion). Mejor componer.
- **No tener orquestador (manual).** Rechazado: el estado actual. Funciona para 1-2 proyectos pero ya estamos viendo friccion con ecosistemas multi-proyecto.

## Evolucion

| Fecha | Cambio |
|-------|--------|
| 2026-08-08 | Version inicial. Define el manifiesto `sdd-multi.json` y la herramienta `orchestrate-multi.mjs`. |
| 2026-08-08 | v0.4.1: implementado `upgrade-all.mjs` — upgrade masivo de todos los proyectos registrados en el `registry.json`. Usa el mismo catalogo unico diseniado en este ADR. |
