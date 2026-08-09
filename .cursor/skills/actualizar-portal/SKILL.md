---
name: actualizar-portal
description: >-
  Actualiza una instancia del SDD Portal a la version mas reciente del seed.
  Usar cuando el usuario pide "actualizar el portal", "upgrade del portal",
  o cuando se detecta que .portal-version es menor que la ultima version del seed.
---

# Actualizar portal (SP-01)

## Cuando

- El usuario pide "actualizar el portal" o "upgrade del portal".
- Se detecta que `.portal-version` es menor que la version mas reciente de `sdd-portal_seed`.
- Se agregaron nuevas features al portal seed (doc-viewer, flow-maker, admin panel mejorado) que la instancia desplegada no tiene.

## Paths

- Version: `.portal-version`
- Changelog: `CHANGELOG.md` (en el seed)
- Script: `tools/upgrade-portal.mjs`
- Regla: `.cursor/rules/sdd-portal-upgrade.mdc`

## Pasos

1. Verificar `.portal-version` actual del portal desplegado.
2. Identificar la version mas reciente del seed (leer `.portal-version` del seed o `CHANGELOG.md`).
3. Clonar o descargar la version target del portal seed.
4. Ejecutar preview:
   ```
   node tools/upgrade-portal.mjs --source <ruta-seed> --to <version-target> --dry-run
   ```
5. Mostrar resumen al usuario:
   - Safe overlays (X archivos — automaticos)
   - Merge candidates (Y archivos — requieren confirmacion)
   - No touch (Z archivos — ignorados)
6. Preguntar si aplicar.
7. Ejecutar sin `--dry-run`:
   ```
   node tools/upgrade-portal.mjs --source <ruta-seed> --to <version-target> --yes
   ```
   O usar modo interactivo (sin `--yes`) para decidir archivo por archivo los merge candidates.
8. Si `package.json` fue modificado, sugerir `npm install`.
9. Resumir cambios aplicados y archivos con backup `.bak`.

## Categorias de archivos

- **Safe overlay:** `src/lib/*.ts`, `src/components/docs/**`, `src/app/[eco]/[proyecto]/docs/**`, `src/app/admin/`, `src/components/ui/**`, `scripts/`, `next.config.ts`, `.env.example`, `public/registry.json`, `.cursor/`. Se sobrescriben automaticamente con backup.
- **Merge candidate:** `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/[eco]/page.tsx`, `src/app/[eco]/[proyecto]/page.tsx`, `src/components/layout/`, `README.md`. Muestran diff y piden confirmacion.
- **No touch:** `.env.local`, `.env`, `public/specs/**`, `out/`, `.next/`, `.vercel/`, `docs/adr/ADR-*` (existentes), `node_modules/`. Nunca se tocan.

## No hacer

- Tocar `.env.local` ni `.env` (contienen tokens y secrets).
- Sobrescribir `public/specs/` (datos de la instancia).
- Tocar `out/`, `.next/` ni `.vercel/` (build output y config de deploy).
- Hacer upgrade de portal desde un repo que NO es una instancia del portal (verificar que existe `src/app/layout.tsx` o `next.config.ts`).
