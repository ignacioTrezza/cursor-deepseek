# EVO-2026-08-05 — Estrategia de upgrade del starter (Fase 2: git remote + cherry-pick)

- ID: EVO-2026-08-05-upgrade-strategy
- Titulo: Estrategia de upgrade del SDD starter — Fase 1 (CHANGELOG + CLI) y diseño de Fase 2 (git remote + cherry-pick)
- Tipo: feature
- Estado: en curso
- Fecha: 2026-08-05
- Owner: Arquitectura SDD

## Contexto

El SDD-starter es una plantilla que se copia (no se forkear). Los proyectos derivados viven su propia vida. Con la Fase 1 (`CHANGELOG.md` + `tools/upgrade-sdd.mjs`) ya pueden actualizarse desde una copia fresca del starter, pero el flujo requiere descargar manualmente la nueva versión.

La **Fase 2** agrega el starter como remote git, permitiendo cherry-pick selectivo de cambios sin salir del flujo git del proyecto.

## Impacto en documentación

- **Nuevo archivo:** `CHANGELOG.md` en raíz del starter con entradas SemVer y clasificación safe overlay / merge candidate / no touch.
- **Nuevo archivo:** `.sdd-version` con la versión actual del starter instanciada.
- **Nuevo script:** `tools/upgrade-sdd.mjs` — CLI de upgrade Fase 1 (modo local, `--source`).
- **Modificado:** `tools/bootstrap-sdd.mjs` — crea `.sdd-version` al instanciar.
- **Modificado:** `README.md` — nueva sección "Actualizar el starter".
- **Este EVO:** documenta el diseño de Fase 2 (no implementado aún).

## Impacto técnico

### Fase 1 (implementada)

`tools/upgrade-sdd.mjs`:

1. Lee `.sdd-version` (versión actual del proyecto).
2. Lee `CHANGELOG.md` de una copia fresca del starter (`--source`).
3. Clasifica archivos modificados entre versiones en safe overlay / merge candidate.
4. Muestra resumen y pide confirmación.
5. Aplica safe overlays automáticamente con backup `.bak`.
6. Para merge candidates, muestra diff y pregunta interactivamente.
7. `--yes` para aplicar todo sin preguntar.
8. `--dry-run` para previsualizar sin aplicar.
9. Actualiza `.sdd-version` al final.

Clasificación definida en `CHANGELOG.md`:

| Categoría | Qué incluye | Comportamiento en upgrade |
|-----------|-------------|---------------------------|
| Safe overlay | `.cursor/`, `tools/mcp-specs/`, `tools/validate-*.mjs` | Sobrescribe automático con `.bak` |
| Merge candidate | `PROCESO-DESARROLLO.md`, `AGENTES.md`, `backlog/`, `adopcion/`, `automations/` | Diff + confirmación interactiva |
| No touch | `producto/`, `insumos/`, `evolucion/`, `este_proyecto/`, `comunicacion-*/`, `SPEC_PIN` | Nunca se toca |

### Diseño de Fase 2 (git remote + cherry-pick)

#### Motivación

La Fase 1 cubre el caso "tengo una copia fresca del starter y quiero actualizar mi proyecto". La Fase 2 cubre el caso "quiero elegir qué cambios aplicar desde el historial de commits del starter, sin descargar nada extra".

#### Mecanismo

1. **El starter publica releases como tags git** (`starter-v0.2.0`, `starter-v0.3.0`), no solo tags de specs (`specs-v*`). Cada tag del starter incluye el CHANGELOG actualizado.

2. **El proyecto agrega el starter como remote:**

   ```bash
   git remote add starter https://github.com/ORG/sdd-starter.git
   git fetch starter --tags
   ```

3. **Flujo de upgrade vía cherry-pick:**

   ```bash
   # Ver commits entre versiones (solo safe overlays y merge candidates)
   git log starter-v0.1.0..starter-v0.2.0 --oneline -- .cursor/ tools/ documentacion/desarrollo/

   # Cherry-pickear un commit específico (ej. fix de una regla)
   git cherry-pick <commit-hash>

   # O mergear un rango (para actualizaciones mayores)
   git cherry-pick starter-v0.1.0..starter-v0.2.0
   ```

4. **Script helper `tools/upgrade-sdd.mjs --remote` (extensión futura):**

   ```bash
   # Fase 2 (no implementado): hace fetch + cherry-pick guiado
   node tools/upgrade-sdd.mjs --remote starter --to 0.2.0
   ```

   Internamente:
   - `git fetch starter --tags`
   - `git log starter-v{CURRENT}..starter-v{TARGET} --oneline -- <safe overlay paths>`
   - Cherry-pickea commits de safe overlays automáticamente.
   - Muestra commits de merge candidates y pregunta cuáles aplicar.
   - Actualiza `.sdd-version`.

#### Comparativa Fase 1 vs Fase 2

| Criterio | Fase 1 (`--source`) | Fase 2 (`--remote`) |
|----------|---------------------|---------------------|
| Requisito previo | Tener copia fresca del starter descargada | Tener el starter como remote git |
| Granularidad | Todo o nada por versión | Cherry-pick de commits individuales |
| Resolución de conflictos | Sobrescribe o skip (merge candidates) | Git merge estándar (con conflict markers) |
| Curva de aprendizaje | Baja (CLI simple) | Media (requiere entender cherry-pick) |
| Cuándo usarlo | Upgrades de rutina, equipos que no quieren tocar git avanzado | Equipos que personalizaron merge candidates y quieren aplicar solo fixes puntuales |

#### Recomendación de adopción

- **Fase 1** es suficiente para la mayoría de los proyectos. Cubre el 90% de los casos de upgrade.
- **Fase 2** se habilita cuando un proyecto tiene personalizaciones significativas en archivos merge candidate y necesita aplicar solo cambios específicos del starter (ej. un fix de seguridad en una regla, sin sobrescribir su `PROCESO-DESARROLLO.md` customizado).
- No son excluyentes: un proyecto puede usar Fase 1 para upgrades mayores y Fase 2 para hotfixes puntuales.

## Cierre

- **Resultado:** Fase 1 implementada (`CHANGELOG.md`, `.sdd-version`, `tools/upgrade-sdd.mjs`, bootstrap y README actualizados). Fase 2 diseñada y documentada en este EVO; implementación pendiente para cuando haya demanda de cherry-pick selectivo.
- **Evidencias:**
  - `CHANGELOG.md` con release 0.1.0 y clasificación de archivos.
  - `.sdd-version` con `0.1.0`.
  - `tools/upgrade-sdd.mjs` con soporte para `--source`, `--dry-run`, `--yes`.
  - `tools/bootstrap-sdd.mjs` crea `.sdd-version`.
  - `README.md` con sección "Actualizar el starter".
