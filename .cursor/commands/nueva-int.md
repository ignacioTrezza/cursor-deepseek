# Nueva INT

Registrá una pendiente de integración (`INT-*`) con una contraparte.

## Pasos

1. Pedí (si falta):
   - Contraparte / servicio (ej. `backend`, `bff`) → carpeta `documentacion/desarrollo/comunicacion-<servicio>/`
   - Necesidad (una frase)
   - `SRS-RQF-*` / `SRS-RN-*` que motivan el pedido
   - Si es bloqueante (sí/no)
2. Si la carpeta `comunicacion-<servicio>/` no existe: cloná `documentacion/desarrollo/comunicacion/_plantilla/` a ese path (avisá al usuario).
3. Abrí `pendientes-integracion.md` y calculá el siguiente `INT-NNN`.
4. Agregá una fila con: ID, necesidad, SRS, bloqueante, responsable (si hay), fecha de hoy, Estado=`Abierto`.
5. Si el usuario quiere, agregá una nota en `documentacion/desarrollo/backlog/_inbox.md` con `@para:<rol>` apuntando al mismo `INT-*`.
6. Confirmá el `INT-*` y la ruta al usuario.

No inventes el contrato final en `producto/CONTRATO-API.md`.
