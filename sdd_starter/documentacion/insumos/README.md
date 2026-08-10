# Insumos (cantera)

> **Rol:** material crudo para armar o enriquecer `producto/`. **No** es documentación FINAL.

| Qué vive acá | Qué no |
|--------------|--------|
| Fuentes convertidas a Markdown (`fte-NNN-*.md`) | Requisitos verificables (van al SRS) |
| Índice `INDICE-FUENTES.md` con IDs `FTE-*` | Contratos publicados (`API-*`) |
| PDF/PPTX originales solo si hace falta conservar el binario | Código de producción |

## Flujo

1. Dropear fuentes en una carpeta temporal (o pasar path al CLI).
2. Correr ingesta: `node tools/ingesta/src/index.js --from <carpeta>`.
3. Revisar `INDICE-FUENTES.md` y los `fte-*.md`.
4. Destilar con skill `destilar-fuentes` / command `/destilar-fuente` → glosario → PRD/SRS + EVO.

## Precedencia

`producto/` manda. La cantera se cita por `FTE-*`; no se usa como fuente de verdad en desarrollo ni QA.
