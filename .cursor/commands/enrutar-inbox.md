# Enrutar inbox

Procesá a mano `documentacion/desarrollo/backlog/_inbox.md` (fallback si el hook H-01 no corre).

## Pasos

1. Leé `_inbox.md` y `documentacion/desarrollo/backlog/routes.json`.
2. Para cada fila de tabla con tag `@para:<rol>` o `@de:<rol>`:
   - Resolvé el archivo destino según `routes.json` (`a` o `de`).
   - Appendé la fila **sin el tag** al destino.
   - Eliminá la fila del inbox.
3. No muevas filas sin tag (dejálas).
4. Reportá: lista `tag → archivo` de lo movido.

No inventes IDs. No promociones a `producto/` desde este command.
