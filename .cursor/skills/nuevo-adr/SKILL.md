---
name: nuevo-adr
description: >-
  Crea un ADR (Architecture Decision Record) correlativo desde la plantilla SDD.
  Usar cuando hay una decisión de arquitectura relevante o que reemplaza otra previa.
---

# Nuevo ADR

## Cuándo

- Decisión estructural (estado, stack, boundaries, contratos, persistencia).
- Se reemplaza una decisión ya documentada.
- El usuario pide “dejar un ADR”.

## Paths

- Plantilla: `documentacion/desarrollo/adr/000-plantilla-adr.md`
- Destino: `documentacion/desarrollo/adr/NNN-<slug>.md`
- Índice: `documentacion/desarrollo/adr/README.md`

## Pasos

1. Confirmar que es **una** decisión (si hay varias, varios ADR).
2. Calcular `NNN` siguiente (excluir `000-plantilla` y README).
3. Copiar plantilla → `NNN-<slug>.md`.
4. Completar Contexto, Decision, Consecuencias (+/−), Alternativas.
5. Estado inicial: `Propuesto` (o `Aprobado` si el usuario ya lo cerró).
6. Si impacta requisitos o arquitectura publicada: enlazar desde `producto/ARQUITECTURA-DISENO.md` o matriz.

## No hacer

- ADR por cada fix menor (usar EVO).
- Consecuencias solo positivas: anotar trade-offs.
