---
name: nuevo-evo
description: >-
  Crea un registro EVO-* de evolución a partir de la plantilla SDD.
  Usar cuando un cambio relevante de comportamiento, fix o feature necesita
  bitácora en documentacion/desarrollo/evolucion/.
---

# Nuevo EVO

## Cuándo

- Feature, fix o refactor con impacto en producto o arquitectura.
- Cierre de un slice que deba quedar trazable (DoD).
- El usuario pide “documentar el cambio” / “armar EVO”.

## Paths

- Plantilla: `documentacion/desarrollo/evolucion/plantilla-cambio.md`
- Destino: `documentacion/desarrollo/evolucion/EVO-YYYY-MM-DD-<slug>.md`

## Pasos

1. Obtener título/slug, tipo, owner (preguntar si falta).
2. Copiar plantilla al nombre `EVO-YYYY-MM-DD-<slug>.md`.
3. Completar metadatos + Contexto; Impacto doc (PRD/SRS/Trazabilidad) con IDs reales.
4. Impacto técnico: archivos/módulos tocados.
5. Cierre: Resultado / Evidencias (o TODO si aún está en curso; Estado acorde).
6. Si cierra un SRS, actualizar matriz (skill `actualizar-trazabilidad`).

## No hacer

- Inventar `SRS-*` / `INT-*`.
- Sustituir al SRS: el EVO resume, no redefine requisitos.
