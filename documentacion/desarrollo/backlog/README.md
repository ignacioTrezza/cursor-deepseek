# Backlog (bitácora por rol)

> `a_*` = pedidos **a** ese rol · `de_*` = respuestas **de** ese rol.  
> Escritura preferida: [`_inbox.md`](./_inbox.md) con tags → hook H-01.  
> Roles: [`routes.json`](./routes.json).

## Roles (Enterprise)

| Rol | Tag inbox | Carpeta | Responsabilidad típica |
|-----|-----------|---------|------------------------|
| `frontend` | `@para:frontend` / `@de:frontend` | `frontend/` | UI, estado cliente, accesibilidad, diseño responsive |
| `backend` | `@para:backend` / `@de:backend` | `backend/` | Lógica de negocio server-side, APIs REST/GraphQL, workers |
| `bff` | `@para:bff` / `@de:bff` | `bff/` | Backend For Frontend: orquestación, agregación, adaptación por cliente |
| `db` | `@para:db` / `@de:db` | `db/` | Base de datos, PL/SQL, migraciones, esquemas, stored procedures, paquetes |
| `qa` | `@para:qa` / `@de:qa` | `qa/` | Testing, criterios de aceptación, planes de prueba, regresiones |
| `producto` | `@para:producto` / `@de:producto` | `producto/` | Visión de producto, PRD, priorización, criterios de negocio |

> El proyecto que instancia el starter puede ajustar roles según su escala.  
> El seed Enterprise cubre el caso multi-equipo con separación clara de boundaries.

## Ciclo

1. Pedido en `a_<rol>.md` (vía inbox o directo).
2. Respuesta en `de_<rol>.md`.
3. Promover lo cerrado a `producto/`, `comunicacion-<servicio>/` o matriz — el backlog no es la fuente de verdad final.

### Stale / ownership

- Filas sin respuesta > 14 días son candidatas a limpieza.
- Automation **A-CRON-STALE** (ver [`../AGENTES.md`](../AGENTES.md) § Automations) reporta filas abandonadas.
- Skill `/enrutar-inbox` mueve filas del inbox al rol correcto.

## Agregar un rol

1. Carpeta `backlog/<rol>/` con `a_<rol>.md` y `de_<rol>.md`.
2. Entrada en `routes.json`.
3. Documentar el tag en esta sección.
