# ADR-005: Doc-Viewer + Flow Maker integrados al SDD Portal

**Fecha:** 2026-08-07
**Estado:** Aceptado
**Decisores:** Ignacio

---

## Contexto

Existian dos forks manuales del mismo servidor Express (doc-viewer):

- **AHA** (`tas-doc-viewer`): servidor Express en `:3333` que sirve un visor Markdown (`/`) y un Flow Maker (`/flows/`), leyendo de `documentacion_tas_2026/`.
- **Peritando** (`peritando-doc-viewer`): misma arquitectura, leyendo de `multi-bot-b3-pericias/docs/`.

Ambos comparten ~90% del codigo (Express + marked + SortableJS + IDs cliqueables) y difieren en ~10% hardcodeado (patrones de ID, ruta de docs, branding).

## Decision

Portear la funcionalidad del doc-viewer y flow-maker al SDD Portal como rutas `/[eco]/[proyecto]/docs` y `/[eco]/[proyecto]/docs/flows`.

### Motivacion

1. **No duplicar servidores Express** por proyecto. El portal es la ventana unica.
2. **Aprovechar GitHub API** para leer/escribir docs (mismo patron que el admin panel).
3. **Parametrizar via `doc-viewer.config.json`** en cada repo, reemplazando las constantes hardcodeadas.
4. **Conservar la UI y estilo** del doc-viewer original (paleta GitHub Dark, sidebar, IDs cliqueables, SortableJS).

### Consecuencias

- El doc-viewer **no necesita deploy separado**. Vive en el portal.
- Las operaciones de escritura (guardar .md, guardar flujo) crean **PRs** contra el repo del proyecto.
- No hay filesystem local. Todo pasa por GitHub API.
- Las capturas Playwright quedan postergadas (el endpoint devuelve 503 hasta tener `browser-screenshots`).

### Alternativas consideradas

- **Mantener doc-viewer como herramienta local (Express)**. Rechazado: requiere deploy separado por proyecto, duplica codigo, no es accesible desde el portal.
- **Generar static site por proyecto (GitHub Pages)**. Rechazado: solo lectura, pierde Flow Maker y edicion.

---

## Configuracion por proyecto

Cada proyecto define un `doc-viewer.config.json` en su raiz:

```json
{
  "docsRoot": "documentacion/",
  "idPatterns": {
    "patterns": ["SRS-RQF-\\d+", "API-\\d+", "INT-\\d+", "FLOW-[a-f0-9]{8}", "CARD-[a-f0-9]{8}"],
    "mappings": {
      "SRS-RQF-\\d+": "producto/SRS.md",
      "FLOW-[a-f0-9]{8}": "__flow__",
      "CARD-[a-f0-9]{8}": "__card__"
    }
  },
  "branding": {
    "title": "Mi Proyecto",
    "welcomeStorageKey": "mi-proyecto-doc-viewer-hide-welcome"
  },
  "capture": { "enabled": false, "baseUrl": "" },
  "explorerHints": { "producto": "Documentacion FINAL del proyecto" }
}
```

Este archivo vive en el repo del proyecto (categoria **No touch** en el CHANGELOG del starter) y es leido por el portal via GitHub API.

## Evolucion

| Fecha | Cambio |
|-------|--------|
| 2026-08-08 | v0.2.1: intento fallido de extraer el Doc-Viewer a `@sdd/doc-viewer`. Revertido porque contradice este ADR, se edito el seed directamente, y no tuvo ADR previo. Ver ADR-006. |
| 2026-08-07 | Version inicial. Port de AHA/Peritando al portal. |
