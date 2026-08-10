---
name: actualizar-trazabilidad
description: >-
  Actualiza la matriz de trazabilidad SDD al cerrar o avanzar un requisito.
  Usar cuando se implementa código ligado a SRS-*, se pide cerrar un requisito,
  o hay que anotar evidencia (EVO, test, ruta) en matriz-trazabilidad.md.
---

# Actualizar trazabilidad (S-01)

## Cuándo

- Cierre o avance de un `SRS-RQF-*` / `SRS-RQNF-*` en código.
- El usuario pide “actualizar matriz” / “marcar implementado”.
- Definition of Done de un feature/fix (paso 5 del proceso).

## Paths

- Matriz: `documentacion/desarrollo/matriz-trazabilidad.md`
- Evidencias típicas: `documentacion/desarrollo/evolucion/EVO-*.md`, tests, rutas de código
- IDs: `documentacion/desarrollo/convencion-ids-y-versionado.md`

## Pasos

1. Identificar el/los `SRS-*` afectados (no inventar IDs).
2. Abrir la matriz; crear fila si falta.
3. Actualizar: INT/API, módulo/ruta, prueba, **Evidencia**, **Estado**.
4. Estados:
   - **Implementado**: hay código; evidencia mínima (ruta o EVO).
   - **Verificado**: evidencia de prueba (automática o manual anotada). Sin evidencia → no usar Verificado.
5. Si el cambio es relevante y no hay EVO, proponer crear uno (`nuevo-evo` / skill `nuevo-evo`).
6. Resumir al usuario las filas tocadas.

## No hacer

- Marcar Verificado “de onda”.
- Duplicar el texto del SRS en la matriz; alcanza el ID + evidencia.
