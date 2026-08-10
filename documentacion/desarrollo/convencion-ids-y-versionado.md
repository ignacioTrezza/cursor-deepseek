# Convención de IDs y versionado

> **Agentes / IA:** al crear un requisito o pendiente, usar **solo** estos prefijos.

## 1. Precedencia documental

| Ubicación | Rol |
|-----------|-----|
| `documentacion/producto/` | **FINAL** |
| `documentacion/desarrollo/` | Trabajo en curso |
| `documentacion/desarrollo/este_proyecto/` | Único de este producto |
| `documentacion/insumos/` | **Cantera** — fuentes `FTE-*`; no reemplaza `producto/` |
| Cantera legacy (`docs/` u otra) | Insumo; preferir migrar a `insumos/` |

## 2. Precedencia contratos

| Ubicación | Rol |
|-----------|-----|
| `producto/CONTRATO-API.md` (o contrato por boundary) | **FINAL** |
| `comunicacion-<servicio>/` | Borrador; promover al cerrar |

## 3. Prefijos

| Prefijo | Uso |
|---------|-----|
| `FTE-` | Fuente ingerida en `documentacion/insumos/` (`INDICE-FUENTES.md`) |
| `PRD-FLOW-` / `PRD-ITEM-` / `RN-P-` | Producto (si hay PRD) |
| `SRS-RQF-` / `SRS-RQNF-` / `SRS-RN-` | SRS |
| `API-` | Contrato publicado |
| `INT-` | Pendiente en `comunicacion-<servicio>/` |
| `ADR-` | `adr/NNN-*.md` |
| `EVO-` | `evolucion/` |

### Reglas

- Numeración: tres dígitos (`001`, `002`, …). No reutilizar IDs dados de baja.
- Trazabilidad por ID estable, no solo por línea de archivo.
- Cada `INT-*` lista los `SRS-*` que motiva.
- Ítems destilados desde cantera citan `FTE-*` (columna **Fuente** en glosario / PRD / SRS).

## 4. Versionado de docs maestros

Cabecera en `producto/`:

- `Version:` MAJOR.MINOR.PATCH (contenido del doc)
- `Fecha:`
- `Changelog:` opcional por release de doc
