# ADR 004 — Adopción incremental en repos existentes

- Estado: Propuesto
- Fecha: 2026-08-05
- Decisores: Arquitectura SDD

## Contexto

El starter SDD asume repositorio **nuevo** (o spec-hub desde cero). El README dice "Copia `sdd_starter/` al repo destino (o usalo como base del monorepo/spec-hub)". `bootstrap-sdd.mjs` solo clona `comunicacion-<svc>/`, instala npm y valida estructura.

Falta el escenario más común en Enterprise:

1. **Repo existente con código legacy** (2000 commits, código en producción, CI propio, carpeta `src/` poblada) que quiere adoptar SDD.
2. **Repo existente que se suma a un ecosistema preexistente** (spec-hub ya versionado, contratos por boundary ya definidos, backlog multi-rol corriendo).
3. **Repo existente con backlog propio** (issues, tickets, kanban) que necesita migrar a formato inbox sin perder historia.

Ver hueco detectado: el starter no tiene "modo adopción" ni "modo migración".

## Decision

Implementar **adopción incremental en tres fases**, con un principio rector de **no rewrite**: SDD se agrega al repo sin reestructurar el código existente.

### Principios

1. **No rewrite**: las carpetas `documentacion/`, `.cursor/` y `tools/` se copian junto al código existente; el código sigue donde estaba. No se exige mover nada.
2. **Incremental, no big-bang**: el repo arranca en fase mínima y escala según el equipo lo demande.
3. **SPEC_PIN retroactivo**: si el repo ya consume APIs del ecosistema, se crea un pin con la versión de specs que corresponde a su estado actual. No se asume "versión más reciente" forzosamente.
4. **Backlog importable**: issues/tickets existentes se mapean a formato inbox (`_inbox.md`) con IDs opcionales; no se pierde historia. El viejo tracker puede coexistir durante la transición.
5. **CI progresivo**: arranca con `validate-ids` (sin `--strict`), escala a `validate-matriz` y finalmente a `validate-version-header`.

### Fases de adopción

| Fase | Qué se activa | CI gate | Tiempo típico |
|------|---------------|---------|---------------|
| **Mínima** | `.cursor/rules/` + `tools/` (install) + `SPEC_PIN` + `matriz-trazabilidad.md` (vacía o con mapeo inicial de los pocos IDs ya implementados) + `este_proyecto/` (runbooks existentes) | Ninguno | ~1 hora |
| **Intermedia** | + `comunicacion-<servicio>/` + `INT-*` para integraciones existentes + `backlog/` (importado del tracker viejo) + CI `sdd-dod.yml` (solo `validate-ids`, sin `validate-matriz --strict`) | `validate-ids` (no bloquea faltantes de matriz) | ~1 día |
| **Completa** | + `producto/` local (si el repo también publica specs) + `validate-matriz --strict` + `validate-version-header` + catálogo de automations activo | Los 3 scripts en modo estricto | ~1 sprint |

### Asignación a ecosistema preexistente

Cuando un repo existente se suma a un ecosistema con spec-hub ya corriendo:

1. **Clonar `SPEC_PIN`** del spec-hub al repo (versión actual del ecosistema, o la versión que el repo ya implementa de facto).
2. **Identificar pares**: qué otros repos del ecosistema ya se integran con este. Crear `comunicacion-<servicio>/` por cada uno.
3. **Mapear endpoints/paquetes existentes**: si el repo ya consume APIs del spec-hub, mapear cada endpoint a su `API-*`. Si consume APIs que no están en el spec-hub, crear `INT-*` como pendiente.
4. **Registrar el repo** en `este_proyecto/mapa-repos.md` del spec-hub para que el ecosistema sepa que existe.

### Backlog existente → formato inbox

| Fuente | Destino SDD | Notas |
|--------|-------------|-------|
| Issue tracker (GitHub Issues, Jira, etc.) | `_inbox.md` con tag `@para:<rol>` | ID original como referencia en columna "Ref"; no se exige `SRS-*` inmediato |
| Tickets cerrados | `este_proyecto/historial-migracion.md` | No se importan al inbox activo; se archivan para auditoría |
| Documentación técnica existente (README, wiki) | `este_proyecto/` | Se mueve o referencia; no se duplica |
| CI/CD existente | Se mantiene; se agrega `sdd-dod.yml` como job adicional | No se reemplaza el CI existente |

## Consecuencias

### Positivas

- Un repo con 2000 commits puede adoptar SDD en ~1 hora (fase mínima) y escalar a su ritmo.
- No se fuerza reestructuración de código ni migración de CI existente.
- El backlog viejo no se pierde: se archiva o se mapea gradualmente.
- La asignación a ecosistema es explícita (`SPEC_PIN` + `comunicacion-*/` + registro en mapa-repos).
- El equipo decide cuándo pasar a fase intermedia o completa; no hay deadline externo.

### Negativas / trade-offs

- En fase mínima, el CI no bloquea nada → el enforcement real llega en fase intermedia/completa.
- El mapeo de backlog existente a formato inbox es manual (no hay script de migración automática desde Jira/GitHub Issues).
- Si el repo no actualiza `SPEC_PIN`, puede quedar desfasado del spec-hub (mismo riesgo que sin SDD, pero ahora visible).
- `este_proyecto/historial-migracion.md` puede acumular ruido si no se limpia después de la transición.

## Alternativas evaluadas

1. **Big-bang: exigir reestructuración completa**: inviable para repos legacy; el costo de migración supera el beneficio.
2. **SDD solo para código nuevo**: deja el código legacy sin trazabilidad; no cierra el propósito de SDD.
3. **Script de migración automática desde Jira/GitHub Issues**: acopla el starter a APIs externas; mejor como tooling opcional en `este_proyecto/` del repo que adopta, no en el starter genérico.
