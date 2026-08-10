---
name: promover-int-contrato
description: >-
  Promueve una fila INT-* cerrada desde comunicacion-<servicio>/ hacia
  producto/CONTRATO-<boundary>.md como API-* (según el boundary que
  corresponda: BFF, DB, etc.). Usar cuando front y contraparte acordaron
  el contrato y hay que publicarlo como FINAL.
---

# Promover INT → contrato API

## Cuándo

- Un `INT-*` pasó a cerrado/acordado.
- El usuario pide “promover a CONTRATO-API” / “publicar endpoint”.

## Paths

- Origen: `documentacion/desarrollo/comunicacion-<servicio>/pendientes-integracion.md` (y `acuerdos-api.md` si hay minuta)
- Destino: `documentacion/producto/CONTRATO-<boundary>.md` (índice en `CONTRATO-API.md`)
- Trazabilidad: `documentacion/desarrollo/matriz-trazabilidad.md`
- IDs: `documentacion/desarrollo/convencion-ids-y-versionado.md`

## Pasos

1. Identificar `INT-*` y leer necesidad + SRS asociados + acuerdo (si existe).
2. Verificar que no se esté inventando el contrato: debe haber acuerdo explícito del usuario/equipo.
3. Asignar siguiente `API-NNN` en el `CONTRATO-<boundary>.md` que corresponda (BFF, DB, etc.).
4. Completar fila: Dominio, Endpoint, Método, Request, Response, Errores, Obs. (incluir “promovido desde INT-NNN”).
5. En `pendientes-integracion.md`: Estado del INT → cerrado/promovido + puntero a `API-NNN`.
6. Actualizar matriz (columnas INT/API) y, si aplica, nota en backlog `de_*`.
7. Si el SRS mencionaba la interfaz como pendiente, actualizar la redacción en `producto/SRS.md` citando `API-*`.

## No hacer

- Rellenar `CONTRATO-API.md` con supuestos sin acuerdo.
- Borrar el historial del INT (marcar promovido, no reutilizar el número).
