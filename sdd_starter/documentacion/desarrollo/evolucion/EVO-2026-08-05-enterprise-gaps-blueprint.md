# EVO-2026-08-05 — Cierre de huecos Enterprise y blueprint de enforcement

- ID: EVO-2026-08-05
- Titulo: Cierre de huecos Enterprise y blueprint de enforcement
- Tipo: feature
- Estado: terminado
- Fecha: 2026-08-05
- Owner: Arquitectura SDD

## Contexto

El sdd_starter era fuerte en gobernanza de agente dentro de Cursor (rules, skills, hooks, MCP) pero débil en enforcement multi-humano / multi-repo. Se identificaron 7 huecos Enterprise (H-VER, H-BL, H-BR, H-OBL, H-HUB, H-UX, H-ROL) y se implementaron las contramedidas documentales y de infraestructura (L4 CI).

## Impacto en documentacion

- **ADR:** 001 (spec-hub + pin, distribución static site + ids.json), 002 (companion fuera), 003 (enforcement L1-L4), 004 (adopción incremental en repos existentes)
- **PROCESO-DESARROLLO.md:** + política de branches, versionado, CI gate, adopción incremental (repo existente)
- **AGENTES.md:** + sección Automations (contrato + catálogo)
- **Backlog:** `routes.json` extendido (bff, db, qa), seed files creados, README actualizado
- **Contratos:** partición por boundary (CONTRATO-BFF.md, CONTRATO-DB.md), CONTRATO-API.md ahora es índice
- **SPEC_PIN:** creado (v0.1.0)
- **Automations:** catálogo documentado (7 automations: A-PR-DoD, A-PR-Check, A-MERGE-EVO, A-CRON-STALE, A-PUSH-HUB, A-DEPLOY-DOCS, A-NOTIFY-CONSUMERS)
- **README.md (raíz):** reescritura completa con ADRs, enforcement L1-L4, CI scripts, catálogo automations, modelo multi-repo, backlog Enterprise, adopción en repos existentes
- **este_proyecto/README.md:** redefinición para modelo ecosistema — distingue spec-hub vs repo de código, qué va en cada uno, relación con SPEC_PIN
- **adopcion/README.md:** playbook de adopción en 3 escenarios (repo nuevo, existente standalone, existente + ecosistema)

## Impacto tecnico

- **tools/validate-matriz.mjs:** script CI L4 — verifica IDs referenciados tengan fila en matriz
- **tools/validate-ids.mjs:** script CI L4 — verifica IDs huérfanos; nuevo flag `--specs-url` para consumir ids.json externo (sin acceso git al hub)
- **tools/validate-version-header.mjs:** script CI L4 — verifica SemVer y bump
- **.github/workflows/sdd-dod.yml:** workflow CI que corre los 3 scripts como required checks
- **.github/workflows/deploy-docs.yml:** workflow de deploy del spec-hub como static site (patrón)
- **documentacion/desarrollo/automations/:** 7 contratos de automation + README

## Cierre

- Resultado: Starter ahora tiene 4 ADRs de arquitectura (001 con mecanismo de distribución static site + ids.json), 3 scripts CI de validación (L4, validate-ids con `--specs-url`), backlog multi-rol Enterprise, contratos por boundary, SPEC_PIN, 7 automations documentadas (incluyendo A-DEPLOY-DOCS y A-NOTIFY-CONSUMERS), workflow de deploy de docs como patrón, README y PROCESO actualizados con modelo multi-repo y adopción incremental, y playbook de adopción en 3 escenarios. Doc-viewer de Peritando adaptado como companion genérico (SDD_SPECS_DIR configurable, IDs SDD estándar, static build + ids.json). H-HUB (distribución) y H-UX cerrados en papel. Los huecos H-VER, H-BL, H-BR, H-OBL, H-HUB quedan cerrados en papel + CI. H-UX (companion) queda para fase posterior con UI desplegada.
- Evidencias:
  - `adr/001-spec-hub-pin.md`, `002-companion-outside.md`, `003-enforcement-layers.md`, `004-adopcion-incremental.md`
  - `tools/validate-matriz.mjs`, `validate-ids.mjs`, `validate-version-header.mjs`
  - `.github/workflows/sdd-dod.yml`
  - `backlog/routes.json` (6 roles), `backlog/bff/`, `backlog/db/`, `backlog/qa/`
  - `producto/CONTRATO-BFF.md`, `CONTRATO-DB.md`, `SPEC_PIN`
  - `automations/` + `AGENTES.md` (sección Automations)
  - `README.md` (raíz) reescrito con ADRs, enforcement L1-L4, modelo multi-repo, adopción, distribución static site
  - `este_proyecto/README.md` redefinido para ecosistema (spec-hub vs repo de código)
  - `adopcion/README.md` playbook de adopción incremental (con CI via `--specs-url`)
  - `.github/workflows/deploy-docs.yml` patrón de deploy static site
  - `tools/validate-ids.mjs` con flag `--specs-url`
