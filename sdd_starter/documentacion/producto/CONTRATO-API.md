# Contrato API — índice de boundaries

> **Qué es:** punto de entrada a los contratos por boundary.  
> **Agentes / IA:** si falta un endpoint, **no** inventarlo aquí — anotar `INT-*` en `desarrollo/comunicacion-<servicio>/`.  
> Ver ADR 001 — Spec-hub versionado y pin de consumidores.

- Version: 0.1.0
- Fecha: 2026-08-05

## Contratos por boundary

| Boundary | Owner | Contrato | Consumidores |
|----------|-------|----------|--------------|
| BFF (Backend For Frontend) | BFF squad | [`CONTRATO-BFF.md`](./CONTRATO-BFF.md) | Frontend apps |
| DB (Base de datos / PLSQL) | DB squad | [`CONTRATO-DB.md`](./CONTRATO-DB.md) | BFF, Backend services |

> Agregar boundaries según la escala del proyecto. Cada boundary tiene su propio ciclo de versión y CODEOWNERS.

## Convenciones globales

- Auth: TODO
- Errores: TODO
- Timeouts / retries: TODO
- Versionado de endpoints: TODO

## Referencias

- `SRS.md`
- Borradores: `desarrollo/comunicacion-<servicio>/`
- ADR 001 — Spec-hub y pin de versión
