# A-CRON-STALE — Stale backlog detector

- **Trigger:** cron semanal (ej. lunes 9:00 AM)
- **Nivel:** L3 (mantenimiento)
- **Cierra huecos:** H-BL (backlog y roles)

## Propósito

Recorrer los archivos del backlog y detectar:

1. Filas en `_inbox.md` sin mover > N días (default: 7).
2. Filas en `a_<rol>.md` sin respuesta en `de_<rol>.md` > N días (default: 14).
3. `INT-*` en `comunicacion-*/` sin actualización > N días (default: 30).

Genera un reporte y lo deja en `documentacion/desarrollo/evolucion/stale-report-YYYY-MM-DD.md` o comenta en un canal/PR.

## Acción esperada

Crear archivo de reporte:

```markdown
# Stale report — 2026-08-11

## Inbox sin mover (>7 días)
| Fila | Fecha | Destino |
|------|-------|---------|
| ... | ... | ... |

## Pedidos sin respuesta (>14 días)
| Archivo | Fila | Fecha |
|---------|------|-------|
| a_backend.md | "Agregar endpoint X" | 2026-07-20 |

## INTs estancados (>30 días)
| INT | Archivo | Última actualización |
|-----|---------|---------------------|
| INT-005 | comunicacion-bff/pendientes-integracion.md | 2026-06-15 |
```

## Configuración sugerida en dashboard

- Repo: spec-hub
- Schedule: `0 9 * * 1` (lunes 9 AM)
- Action: create file en `evolucion/stale-report-*.md` o comment en PR/issue
- Thresholds configurables: `STALE_INBOX_DAYS=7`, `STALE_PEDIDO_DAYS=14`, `STALE_INT_DAYS=30`
