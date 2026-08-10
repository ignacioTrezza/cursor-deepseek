# Actualizar matriz

Actualizá una fila de `documentacion/desarrollo/matriz-trazabilidad.md`.

## Pasos

1. Pedí (si falta):
   - ID `SRS-RQF-*` / `SRS-RQNF-*` (obligatorio)
   - Nuevo **Estado** (Pendiente / En desarrollo / Implementado / Verificado)
   - **Evidencia** (EVO, test, ruta, captura) — obligatoria si Estado es Implementado o Verificado
   - `INT-*` / `API-*` y módulo/ruta si cambian
2. Localizá la fila del SRS en la matriz. Si no existe, creala con las columnas del encabezado.
3. Actualizá Estado + Evidencia (y demás columnas tocadas).
4. **No** marques Verificado sin evidencia concreta.
5. Confirmá el diff de la fila al usuario.

Alineado a la skill `tools/skills/actualizar-trazabilidad/`.
