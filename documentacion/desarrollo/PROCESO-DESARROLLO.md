# Proceso de desarrollo (SDD)

> **Qué es:** Definition of Workflow humano + hints para agentes (orden doc → código).  
> **Agentes / IA:** ver [`AGENTES.md`](./AGENTES.md). Espejo siempre activo: `.cursor/rules/sdd-proceso-dod.mdc` (R-DoD). Si piden código sin trazabilidad, proponer fila de matriz o EVO primero.

## Bootstrap (producto vacío + cantera)

Si `../producto/` está en TODO/esqueleto y hay fuentes en [`../insumos/`](../insumos/): destilar con skill `destilar-fuentes` / `/destilar-fuente` **antes** del flujo de abajo. Ver rule `sdd-bootstrap-cantera.mdc`.

## Adopción incremental (repo existente)

> Ver ADR 004 y el playbook completo en [`adopcion/README.md`](./adopcion/README.md).

Cuando el repo ya tiene código, CI y backlog previo, SDD se incorpora en tres fases sin reestructurar lo existente:

| Fase | Qué se activa | Tiempo |
|------|---------------|--------|
| **Mínima** | `.cursor/rules/` + `tools/` + `SPEC_PIN` + `matriz-trazabilidad.md` (requisitos ya implementados) + `este_proyecto/` (runbooks, tooling) | ~1 hora |
| **Intermedia** | `comunicacion-<servicio>/` + `INT-*` para integraciones existentes + backlog importado + CI suave (`validate-ids`, sin `--strict`) | ~1 día |
| **Completa** | CI estricto (`validate-matriz --strict` + `validate-version-header`) + automations | ~1 sprint |

**Si el repo se suma a un ecosistema preexistente:**

1. Clonar `SPEC_PIN` del spec-hub al repo (versión que YA implementa de facto).
2. Crear `comunicacion-<servicio>/` por cada par del ecosistema.
3. Mapear APIs consumidas a `API-*` del spec-hub; crear `INT-*` para las no documentadas.
4. Registrar el repo en `este_proyecto/mapa-repos.md` del spec-hub.
5. Importar backlog existente a formato inbox (`_inbox.md`); el tracker viejo puede coexistir durante la transición.

## Flujo obligatorio

1. Revisar documentación maestra (`../producto/`).
2. Contrastar contra código actual.
3. Revisar reglas Cursor (`.cursor/rules/`) y [`AGENTES.md`](./AGENTES.md).
4. Actualizar `../producto/` (y promover acuerdos de `comunicacion-<servicio>/` al contrato final cuando cierren).
5. **Actualizar [`matriz-trazabilidad.md`](./matriz-trazabilidad.md)** — antes o en el mismo PR que el código.
6. Registrar avance en `evolucion/` (EVO-* si el cambio es relevante).
7. Recién después editar código.

## Definition of Done

| Tipo | Criterios mínimos |
|------|-------------------|
| **Feature** | SRS/PRD identificable. API: `INT-*` / `API-*` o contrato actualizado. Si cambia arquitectura: actualizar doc en `producto/`. Prueba automática o manual anotada. Lint/types OK. Matriz al día. |
| **Fix** | Repro + verificación. Si era desviación del SRS, citar requisito. Cambio mínimo. |
| **Refactor** | Sin cambio de comportamiento observable salvo acuerdo. Tests en verde. Doc solo si la arquitectura cambia. |
| **Hotfix** | Parche acotado; riesgo y rollback claros. Post-hoc: EVO o ticket. Smoke del flujo afectado. |

**ADR:** solo si la decisión es relevante o reemplaza una ya documentada.

## Política de branches y versionado

> Ver ADR 001 (spec-hub + pin) y ADR 003 (enforcement L1-L4).

### Ramas de documentación

- **Ramas de doc por boundary**, no un "god branch" de todo `producto/`: ej. `docs/contrato-bff`, `docs/srs-auth`.
- **CODEOWNERS**: `producto/CONTRATO-*.md` → leads del boundary; `producto/SRS.md` → producto + arquitectura; matrices por repo de código → el squad dueño.
- **PRs chicos de doc** mergeados antes del PR de código; o PR de código que solo referencia IDs ya en `main` del hub.
- **Matriz local por repo de código**; el hub no acumula rutas de 6 FEs.
- Prefijo de rama: `feat/SRS-RQF-0xx-…` para que las automations parseen el ID.

### Versionado de specs (hub)

- **PATCH**: correcciones de redacción, tipografía, claridad sin cambio de significado.
- **MINOR**: nuevo requisito compatible (`SRS-RQF-*` nuevo, campo opcional en contrato, glosario nuevo).
- **MAJOR**: breaking change de contrato (`API-*` removido, cambio de firma, cambio de comportamiento de `SRS-RQF-*` existente).
- Tag git: `specs-vX.Y.Z`.
- Cada repo de código: archivo `SPEC_PIN` con la versión que implementa; CI valida que los IDs referenciados existan en esa versión.

### CI gate (L4)

Los scripts `tools/validate-*.mjs` corren en CI como required check. Si detectan huecos (falta fila matriz, ID no encontrado, versión sin bump), el merge se bloquea. Ver [`AGENTES.md § Automations`](./AGENTES.md) para catálogo de automations (L3).

## Uso de IA

| Acción | Dónde |
|--------|--------|
| Reglas por carpeta | `.cursor/rules/*.mdc` |
| Skills | `.cursor/skills/` |
| Destilar cantera | `/destilar-fuente` + `tools/ingesta` |
| Enrutar backlog | `_inbox.md` + tags → hook H-01 |
| Cerrar requisito | Matriz + evidencia (EVO, test, ruta) |
| Instanciar starter | `node tools/bootstrap-sdd.mjs --svc <svc>` |
