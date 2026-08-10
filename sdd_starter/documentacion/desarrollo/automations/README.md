# Cursor Automations — Catálogo SDD

> **Qué son:** automatizaciones cloud de Cursor que corren sobre eventos del repo.  
> **Dónde se crean:** dashboard Cursor (no en el repo).  
> **Dónde está el contrato:** este directorio (`automations/`), uno por automation.  
> Ver ADR 003 — Enforcement en cuatro capas y [`AGENTES.md`](../AGENTES.md) § Automations.

## Catálogo

| ID | Nombre | Trigger | Nivel | Contrato |
|----|--------|---------|-------|----------|
| A-PR-DoD | PR DoD check | PR opened / pushed | L3 (opinativo) | [`A-PR-DoD.md`](./A-PR-DoD.md) |
| A-PR-Check | PR check run | checks / manageCheckRun | L3→L4 (puente) | [`A-PR-Check.md`](./A-PR-Check.md) |
| A-MERGE-EVO | Post-merge EVO | PR merged | L3 (post-hoc) | [`A-MERGE-EVO.md`](./A-MERGE-EVO.md) |
| A-CRON-STALE | Stale backlog | cron semanal | L3 (mantenimiento) | [`A-CRON-STALE.md`](./A-CRON-STALE.md) |
| A-PUSH-HUB | Push hub version | push a `main` en `producto/**` | L3 (alerta) | [`A-PUSH-HUB.md`](./A-PUSH-HUB.md) |
| A-DEPLOY-DOCS | Deploy static site | tag `specs-v*` creado | L3 (dispara deploy) | [`A-DEPLOY-DOCS.md`](./A-DEPLOY-DOCS.md) |
| A-NOTIFY-CONSUMERS | Notificar consumidores | deploy exitoso (o tag `specs-v*`) | L3 (notificacion) | [`A-NOTIFY-CONSUMERS.md`](./A-NOTIFY-CONSUMERS.md) |
| A-REGISTER-PROJECT | Registrar proyecto | spec-hub nuevo (repo creado o primer `specs-v*`) | L3 (registro) | [`A-REGISTER-PROJECT.md`](./A-REGISTER-PROJECT.md) |

## Creación en dashboard

1. Leer el contrato completo de la automation (archivo `.md` correspondiente).
2. Ir al dashboard Cursor y crear la automation con el trigger, alcance y acciones descritas.
3. Probar con un PR de prueba o push simulado.
4. Ajustar thresholds (ej. días para stale, severidad de warnings).

## No hacer

- Depender de las automations como único gate (son L3 opinativas; L4 CI es el hard gate).
- Referenciar productos externos (ej. Linear) en las automations del starter.
- Crear las automations desde este repo: el dashboard es el entorno de ejecución.
