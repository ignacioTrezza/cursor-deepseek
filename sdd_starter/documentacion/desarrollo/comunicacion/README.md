# Comunicación con contrapartes (`comunicacion-<servicio>/`)

> **Qué es:** borrador de integración **por vecino**. Vive en `desarrollo/`, no en `producto/`, no es backlog (pero **destila** del backlog).  
> **Agentes / IA:** no inventar contratos finales aquí; promover a `producto/CONTRATO-API.md` (o contrato por boundary) al cerrar.

## Patrón

Para cada contraparte real del repo, cloná `_plantilla/` como carpeta hermana:

```
desarrollo/
  comunicacion/
    README.md          ← este archivo
    _plantilla/        ← molde
  comunicacion-backend/   ← ejemplo FE ↔ API
  comunicacion-bff/       ← ejemplo FE ↔ BFF
  comunicacion-sql/       ← ejemplo backend ↔ migraciones
```

Cada instancia contiene al menos:

- `pendientes-integracion.md` — filas `INT-*`
- `acuerdos-api.md` — minutas
- `decisiones-compartidas.md` — decisiones provisionales

## Flujo

1. Pedido aparece en backlog (`a_*` / inbox).
2. Se abre o actualiza `INT-*` en la carpeta de la contraparte.
3. Al cerrar acuerdo → promover a contrato en `producto/` + actualizar SRS/matriz.
4. El backlog anota “promovido a …”.

## Seed sugerido al instanciar

Si el proyecto tiene un solo vecino API: copiá `_plantilla/` → `../comunicacion-backend/` (al mismo nivel que esta carpeta `comunicacion/`, o dentro — elegí una convención y manténela).

Recomendación starter: instancias como **hermanas** de `comunicacion/`:

`documentacion/desarrollo/comunicacion-backend/`
