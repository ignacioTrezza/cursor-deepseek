# ADR 003 — Enforcement del DoD en cuatro capas

- Estado: Propuesto
- Fecha: 2026-08-05
- Decisores: Arquitectura SDD

## Contexto

El starter SDD define un Definition of Done (DoD) en `PROCESO-DESARROLLO.md` y lo replica como regla alwaysApply en `.cursor/rules/sdd-proceso-dod.mdc`. Este mecanismo funciona bien con **un agente obediente en sesión Cursor**, pero se rompe en escenarios Enterprise con múltiples humanos:

- Un dev en VS Code sin Cursor no ve las reglas.
- Un PR puede mergearse sin fila de matriz, sin EVO, sin bump de versión.
- Las skills (matriz, EVO, ADR) son **opt-in**: hay que invocarlas; nada obliga a usarlas.
- El único hook (H-01 inbox) no valida matriz, versión ni SRS citado.
- Sin CI, no hay hard gate que impida que un PR incompleto llegue a main.

Ver hueco documentado: H-OBL en plan de huecos SDD.

## Decision

Implementar **cuatro capas progresivas de enforcement**, de la más blanda (ux de agente) a la más dura (CI bloqueante):

| Capa | Mecanismo | Qué hace | Bloquea merge |
|------|-----------|----------|---------------|
| **L1** | Rules + skills (`.cursor/rules/`, `.cursor/skills/`) | Guían al agente en sesión Cursor; ya existen | No |
| **L2** | Hooks locales (`.cursor/hooks.json`) | Al tocar código bajo globs, avisan si falta matriz/EVO (warning, no bloqueo frágil) | No |
| **L3** | Cursor Automations (dashboard cloud) | Comentarios en PR, check runs opinativos | No (check puede ser requerido opcionalmente) |
| **L4** | CI scripts `tools/validate-*.mjs` + workflow `.github/workflows/sdd-dod.yml` | Validan matriz, IDs, versión; **fail** = merge bloqueado | **Sí** |

1. **L1 y L2** corren en la máquina del dev; son asistencias, no gates.
2. **L3** corre en la nube al abrir/pushear PR; da feedback temprano sin bloquear (salvo que el repo configure el check como requerido).
3. **L4** es el **hard gate**: scripts deterministas que corren en CI y fallan el merge si detectan huecos. Los scripts son la *source of truth* del check; las Automations (L3) son un espejo opinativo.

## Consecuencias

### Positivas

- Cierra el hueco H-OBL: un PR sin fila de matriz o sin ID referenciado no mergea.
- Cada capa agrega valor sin bloquear a los devs que trabajan en progreso (L1-L2 son asistencias).
- L4 es determinista y auditable (scripts en el repo, no lógica en dashboard externo).
- El feedback de L3 llega temprano (al abrir PR), no solo al intentar mergear.

### Negativas / trade-offs

- Los scripts `validate-*.mjs` deben mantenerse al día con las convenciones de IDs y formato de matriz.
- Falsos positivos en CI pueden trabar merges legítimos; requiere sintaxis clara de "skip check" (ej. `[skip-sdd]` en commit message).
- L3 (Cursor Automations) depende del dashboard Cursor; si no está disponible, solo L4 queda como gate.

## Alternativas evaluadas

1. **Solo L1 (rules)**: no escala a multi-humano; ya se probó y no cierra H-OBL.
2. **Pre-commit hooks (husky, lefthook)**: frágiles (el dev puede saltarlos con `--no-verify`); no reemplazan CI pero pueden complementar L2.
3. **GitHub Actions required checks + API de Linear**: requiere Linear (hoy descartado). Los scripts locales son más portables.
