# Nuevo EVO

Creá un registro de evolución en este proyecto SDD.

## Pasos

1. Pedí (si falta): título corto en slug, tipo (`feature` / `fix` / `refactor` / `hotfix`), owner.
2. Fecha de hoy en formato `YYYY-MM-DD`.
3. Copiá el contenido de `documentacion/desarrollo/evolucion/plantilla-cambio.md` a un archivo nuevo:
   - Ruta: `documentacion/desarrollo/evolucion/EVO-YYYY-MM-DD-<slug>.md`
4. Completá metadatos (ID, Título, Tipo, Estado=`propuesto` o `en curso`, Fecha, Owner) y el **Contexto** mínimo.
5. Si ya hay impacto conocido en SRS/PRD/matriz, anotarlo; si no, dejá TODO explícito.
6. Confirmá la ruta creada al usuario.

No inventes requisitos nuevos en el EVO: citá IDs existentes (`SRS-*`, `INT-*`, etc.).
