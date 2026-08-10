# Playbook de adopción SDD

> **Qué es:** guía paso a paso para incorporar el SDD starter a un repositorio.  
> **Cuándo usarlo:** al sumar un repo (nuevo o existente) al proceso SDD o a un ecosistema.  
> Ver ADR 004 — Adopción incremental en repos existentes.

## Índice de escenarios

| Escenario | Sección |
|-----------|---------|
| A. Repo nuevo (sin código, sin ecosistema) | [Escenario A](#escenario-a--repo-nuevo) |
| B. Repo existente standalone (sin ecosistema) | [Escenario B](#escenario-b--repo-existente-sin-ecosistema) |
| C. Repo existente que se suma a ecosistema | [Escenario C](#escenario-c--repo-existente--sumarse-a-ecosistema) |

---

## Escenario A — Repo nuevo

> El caso base. El starter ya lo cubre en `README.md` sección "Como instanciar".

### Pasos

1. **Copiar el starter** al repo destino: `cp -r sdd_starter/* mi-repo/` (o usar como base del repo).
2. **Instalar dependencias**: `cd tools/mcp-specs && npm install`, `cd ../ingesta && npm install`. O `node tools/bootstrap-sdd.mjs --svc backend`.
3. **Completar `producto/`**: glosario, PRD, SRS, arquitectura, contratos. O destilar desde cantera (`/destilar-fuente`).
4. **Ajustar roles** en `desarrollo/backlog/routes.json` si el seed no cubre tu equipo.
5. **Definir `SPEC_PIN`**: versión inicial de specs (`0.1.0`).
6. **Llenar `este_proyecto/`**: runbooks, tooling, reglas de equipo.
7. **Activar CI**: el workflow `sdd-dod.yml` ya está en `.github/workflows/`.
8. **Verificar en Cursor**: rules, skills, MCP `sdd-specs` en verde.

---

## Escenario B — Repo existente sin ecosistema

> Un repo con código legacy que quiere adoptar SDD standalone (no es parte de un ecosistema multi-repo).

### Fase mínima (~1 hora)

1. **Preparar el terreno**
   ```bash
   # Desde la raíz del repo existente
   git checkout -b feat/sdd-adopcion-fase-minima
   ```

2. **Copiar estructura SDD sin pisar nada**
   ```bash
   # Copiar documentacion/, .cursor/, tools/ desde el starter
   cp -r /ruta/sdd_starter/documentacion ./
   cp -r /ruta/sdd_starter/.cursor ./
   cp -r /ruta/sdd_starter/tools ./
   cp /ruta/sdd_starter/SPEC_PIN ./
   ```

3. **Instalar dependencias**
   ```bash
   cd tools/mcp-specs && npm install
   cd ../ingesta && npm install
   ```

4. **Crear `SPEC_PIN` inicial**
   - Si el repo no consume specs formales: `echo "0.1.0" > SPEC_PIN`
   - El pin inicial refleja "desde qué versión de specs empieza la trazabilidad".

5. **Crear matriz de trazabilidad mínima**
   - Listar los pocos requisitos que YA están implementados y son evidentes.
   - Marcar como "Implementado" (sin evidencia formal — se retro-llena después).
   - El resto queda "Pendiente".

6. **Mover documentación técnica existente a `este_proyecto/`**
   ```bash
   # Si tenés README.md técnico, wiki, runbooks sueltos:
   mv docs/deploy.md documentacion/desarrollo/este_proyecto/runbook-deploy.md
   mv docs/tooling.md documentacion/desarrollo/este_proyecto/tooling.md
   ```
   No duplicar: si ya está en `este_proyecto/`, borrar el original (o dejar un link).

7. **Commit y merge**
   ```bash
   git add -A
   git commit -m "feat: adopcion SDD fase minima — rules, tools, SPEC_PIN, matriz inicial, este_proyecto"
   ```

8. **Verificar en Cursor**
   - Abrir el repo, confirmar rules activas, MCP `sdd-specs` en verde.

### Fase intermedia (~1 día)

1. **Identificar contrapartes reales**
   - ¿Con qué APIs/servicios se integra este repo? (base de datos, BFF, externos).
   - Por cada una: `node tools/bootstrap-sdd.mjs --svc <nombre>`.

2. **Crear `INT-*` para integraciones existentes**
   - Cada endpoint/paquete que YA se consume pero no está documentado → `INT-*` en `comunicacion-<servicio>/pendientes-integracion.md`.
   - No inventar `API-*` finales; anotar como pendiente.

3. **Importar backlog existente a formato inbox**
   - Issues/tickets activos → filas en `_inbox.md` con tag `@para:<rol>`.
   - Usar ID original (ej. `#142`) como referencia en columna "Ref".
   - Tickets cerrados → `este_proyecto/historial-migracion.md` (solo referencia, no se importan).
   - El viejo tracker puede coexistir durante la transición.

4. **Activar CI en modo suave**
   - Copiar `.github/workflows/sdd-dod.yml` del starter.
   - Modificar para que `validate-matriz` no corra en modo `--strict`.
   - Solo `validate-ids` corre; `validate-matriz` advierte pero no falla.

5. **Rellenar `este_proyecto/`**
   - Entornos de deploy (dev, staging, prod).
   - Tooling local (MCPs, extensiones, scripts).
   - Reglas de equipo (code review checklist, DoR local).

### Fase completa (~1 sprint)

1. **Activar CI estricto**
   - `validate-matriz --strict`: todo ID en código debe tener fila con evidencia.
   - `validate-version-header`: bump cuando cambia `producto/`.

2. **Completar matriz de trazabilidad**
   - Cada `SRS-*` implementado → fila con evidencia (test, EVO, captura).

3. **Cerrar backlog viejo**
   - Migrar los últimos tickets activos a `_inbox.md`.
   - Archivar el tracker viejo (o dejarlo readonly).

4. **Activar automations**
   - Leer `documentacion/desarrollo/automations/`.
   - Crear en dashboard Cursor las que apliquen (A-PR-DoD, A-CRON-STALE).

---

## Escenario C — Repo existente + sumarse a ecosistema

> El caso más completo: repo con código legacy que se integra a un ecosistema multi-repo con spec-hub y contratos ya definidos.

### Paso 0 — Coordinación previa

- Confirmar con el owner del spec-hub que el ecosistema acepta un nuevo repo.
- Obtener la versión actual de `SPEC_PIN` del spec-hub.
- Identificar qué otros repos del ecosistema son pares (FE↔BFF, backend↔DB).

### Fase mínima (~1 hora)

1. **Copiar estructura SDD desde el STARTER (no desde el spec-hub)**
   - `documentacion/`, `.cursor/`, `tools/` vienen del starter (molde vacío).
   - `SPEC_PIN` se copia del **spec-hub** (no del starter).

2. **Setear `SPEC_PIN` desde el spec-hub**
   ```bash
   # El spec-hub tiene su versión actual. Copiarla:
   echo "0.3.0" > SPEC_PIN   # o la versión que este repo YA implementa de facto
   ```

3. **Crear matriz de trazabilidad inicial**
   - Mapear los `API-*` del spec-hub que este repo YA consume.
   - Si consume `API-001` y `API-005` → filas en matriz con estado "Implementado".
   - Los `SRS-*` asociados a esos `API-*` también van en la matriz.

4. **Crear `este_proyecto/`**
   - Runbooks, tooling, reglas de equipo específicas de este repo.
   - Agregar `migracion-specs-v0.3.0.md` (bitácora de qué cambió al adoptar esta versión).

5. **Registrar el repo en el spec-hub**
   - El owner del spec-hub agrega este repo en `este_proyecto/mapa-repos.md`:
     ```
     | fe-panel | Frontend panel admin | React 18 | SPEC_PIN v0.3.0 | @equipo-fe |
     ```

### Fase intermedia (~1 día)

1. **Crear `comunicacion-<servicio>/` por cada par**
   ```bash
   node tools/bootstrap-sdd.mjs --svc bff
   node tools/bootstrap-sdd.mjs --svc db
   ```

2. **Documentar integraciones existentes**
   - Cada endpoint del spec-hub que YA se consume → referencia `API-*` en `acuerdos-api.md`.
   - Cada endpoint/paquete consumido que NO está en el spec-hub → `INT-*` en `pendientes-integracion.md`.
   - Esto revela huecos en el spec-hub: si el repo consume algo no documentado, el spec-hub tiene deuda.

3. **Importar backlog existente**
   - Issues/tickets activos → `_inbox.md` (mismo proceso que Escenario B).
   - Si el backlog tiene ítems que son realmente `INT-*` → moverlos a `comunicacion-<servicio>/`.

4. **Activar CI en modo suave**
   - Si el spec-hub deploya static site (recomendado): `validate-ids --specs-url=https://docs.ecosistema.com/v$(cat SPEC_PIN)/ids.json` — falla si el código cita IDs no presentes en esa versión.
   - Alternativa (sin static site): hacer `git archive` del spec-hub en un paso previo del CI y pasar `--specs-dir`.
   - `validate-ids` verifica que los `SRS-*`/`API-*` referenciados existan en el spec-hub (vía `SPEC_PIN`).
   - `validate-matriz` sin `--strict`: advierte faltantes pero no bloquea.
   - `validate-version-header` no corre (el repo no publica specs; eso lo hace el spec-hub).

   ```yaml
   # Ejemplo CI (GitHub Actions) en repo consumidor:
   - name: Validate IDs against spec-hub
     run: |
       node tools/validate-ids.mjs \
         --specs-url=https://docs.ecosistema.com/v$(cat SPEC_PIN)/ids.json
   ```

### Fase completa (~1 sprint)

1. **CI estricto con pin del spec-hub**
   - `validate-ids --specs-url=https://docs.ecosistema.com/v$(cat SPEC_PIN)/ids.json`: falla si el código cita IDs no presentes en esa versión.
   - `validate-matriz --strict`: todo ID referenciado debe tener fila con evidencia.

2. **Actualizar `SPEC_PIN` cuando el spec-hub bumpée**
   - El spec-hub publica nueva versión (`specs-v0.4.0`).
   - Este repo evalúa impacto, actualiza código si es necesario, bumpéa su `SPEC_PIN`.
   - Registra migración en `este_proyecto/migracion-specs-v0.3.0-a-v0.4.0.md`.

3. **Sincronización bidireccional**
   - Si este repo descubre `INT-*` que deberían ser `API-*` en el spec-hub → promueve vía skill `promover-int-contrato`.
   - Si el spec-hub depreca un `API-*` → este repo recibe el aviso vía `SPEC_PIN` bump o comunicación.

4. **Activar automations**
   - A-PR-DoD, A-PR-Check (contra el spec-hub).
   - A-MERGE-EVO: registra EVO cuando cambia comportamiento.

---

## Checklist rápida (los 3 escenarios)

| Paso | A (nuevo) | B (existente) | C (ecosistema) |
|------|-----------|---------------|----------------|
| Copiar estructura SDD | Si | Si | Si (desde starter) |
| Instalar dependencias | Si | Si | Si |
| `SPEC_PIN` inicial | `0.1.0` | `0.1.0` | Desde spec-hub |
| `producto/` lleno | Si | No (fase completa) | No (lo publica el hub) |
| Matriz inicial | Si (vacía) | Si (requisitos evidentes) | Si (API-* del hub que consume) |
| `comunicacion-*/` | Si | Si (fase intermedia) | Si (por cada par) |
| `este_proyecto/` | Si | Si (migrar docs existentes) | Si (runbooks + migraciones) |
| CI suave | Si | Si (fase intermedia) | Si (fase intermedia) |
| CI estricto | Si | Si (fase completa) | Si (fase completa) |
| Backlog importado | N/A | Si (fase intermedia) | Si (fase intermedia) |
| Registro en mapa-repos | N/A | N/A | Si (el hub) |
| Automations | Opcional | Si (fase completa) | Si (fase completa) |

---

## Referencias

- ADR 004 — Adopción incremental en repos existentes
- `README.md` — Sección "Adopción en repos existentes"
- `PROCESO-DESARROLLO.md` — Sección "Adopción incremental (repo existente)"
- `este_proyecto/README.md` — Qué va en cada tipo de repo
