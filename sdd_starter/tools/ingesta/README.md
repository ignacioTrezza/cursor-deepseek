# Ingesta de fuentes (cantera)

Convierte archivos crudos a Markdown bajo `documentacion/insumos/` y registra `FTE-*` en `INDICE-FUENTES.md`.

## Setup

```bat
cd tools\ingesta
npm install
```

## Uso

Desde la raíz del starter (o del repo que lo contiene):

```bat
node tools\ingesta\src\index.js --from C:\ruta\a\fuentes
```

Opciones:

| Flag | Default | Descripción |
|------|---------|-------------|
| `--from` | (requerido) | Carpeta con `.md`, `.txt`, `.docx`, opcionalmente `.pptx`/`.pdf` |
| `--docs` | `documentacion` | Raíz documental relativa al cwd (o absoluta) |
| `--dry-run` | off | Solo lista acciones, no escribe |

## Formatos

| Extensión | Comportamiento |
|-----------|----------------|
| `.md`, `.txt` | Copia / normaliza a Markdown |
| `.docx` | Convierte con `mammoth` |
| `.pptx`, `.pdf` | Usa `pandoc` si está en PATH; si no, fila en índice con estado `pendiente-conversion` |

## Salida

- `documentacion/insumos/fte-NNN-slug.md`
- Fila en `documentacion/insumos/INDICE-FUENTES.md`
