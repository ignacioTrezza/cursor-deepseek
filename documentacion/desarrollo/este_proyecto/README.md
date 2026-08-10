# Este proyecto

> Carpeta para material **unico de este repo**. El SDD starter la ships **vacia** (solo este README).
> Lo que va aqui depende de que tipo de repo es: spec-hub del ecosistema o repo de codigo.

## Dos contextos

En un ecosistema multi-repo, cada repositorio tiene un rol distinto. `este_proyecto/` se llena segun ese rol:

| Si este repo es... | `este_proyecto/` contiene... |
|--------------------|------------------------------|
| **Spec-hub** (ecosistema) | Gobernanza del ecosistema, onboarding de equipos, como agregar un repo nuevo, politicas cross-cutting, decisiones de arquitectura que afectan a **todo** el ecosistema |
| **Repo de codigo** (FE, BFF, backend, DB/SQL, QA) | Entornos de deploy, tooling local (MCP sqlcl, etc.), reglas de equipo, runbooks, convenciones de codigo, scripts propios |

## Spec-hub (ecosistema)

Si este repo es el spec-hub central, `este_proyecto/` es el lugar para:

- **Onboarding**: como un dev nuevo clona el starter en su repo de codigo, setea `SPEC_PIN`, configura `comunicacion-<servicio>/`.
- **Politicas cross-cutting**: branching strategy del ecosistema, CODEOWNERS sugeridos, cadencia de bumps del spec-hub.
- **Como agregar un boundary nuevo**: pasos para crear `CONTRATO-<nuevo>.md` en `producto/`, asignar owner en CODEOWNERS, crear `comunicacion-<nuevo>/` en los repos consumidores.
- **Mapa de repos del ecosistema**: que repos existen, que boundary implementan, quien es owner de cada uno.
- **Tooling compartido**: scripts de CI que aplican a todo el ecosistema (mas alla de los `tools/validate-*.mjs` del starter).

**Ejemplo de estructura:**

```
este_proyecto/
  onboarding.md           <- Como arrancar un repo nuevo en el ecosistema
  mapa-repos.md           <- FE-1, FE-2, BFF, backend, DB... owners y boundaries
  politica-branches.md    <- Convencion de ramas del ecosistema
  cadencia-bumps.md       <- Cuando y como bumpiar el spec-hub
  agregar-boundary.md     <- Playbook para nuevo boundary
```

## Repo de codigo (FE, BFF, backend, DB/SQL, QA)

Si este repo contiene codigo de aplicacion, `este_proyecto/` es el lugar para:

- **Entornos de deploy**: URLs de dev/staging/prod, variables de entorno, secrets (referencias, no valores).
- **Tooling local**: MCPs especificos de este repo (sqlcl para DB, browser tools para FE), scripts de setup, configuraciones de IDE.
- **Reglas de equipo**: code review checklist, Definition of Ready local, SLAs de respuesta en `comunicacion-<servicio>/`.
- **Runbooks**: procedimientos operativos (deploy, rollback, migraciones, smoke tests).
- **Convenciones propias**: estilo de codigo, naming de branches, formato de commits (mas alla del prefijo `feat/SRS-RQF-*` del proceso SDD).
- **Dependencias y licencias**: inventario de dependencias externas, politicas de actualizacion.

**Ejemplo de estructura:**

```
este_proyecto/
  entornos.md             <- Dev, staging, prod: URLs, como deployar
  tooling.md              <- MCP sqlcl, extensiones, scripts locales
  reglas-equipo.md        <- Checklist de review, DoR local
  runbook-deploy.md       <- Pasos para deployar a produccion
  runbook-rollback.md     <- Pasos para rollback
  convenciones-codigo.md  <- Estilo, naming, formato de commits
```

## Que NO va aqui

| Tema | Donde vive |
|------|-----------|
| Producto del ecosistema (SRS, PRD, glosario, contratos) | Spec-hub `producto/` |
| Proceso SDD generico (flujo, DoD, skills, hooks) | `desarrollo/` (se hereda del starter; no se modifica por proyecto) |
| Comunicacion con pares (FE<->BFF, backend<->DB) | `comunicacion-<servicio>/` |
| Matriz de trazabilidad | `desarrollo/matriz-trazabilidad.md` (local a este repo) |
| ADRs de arquitectura | `desarrollo/adr/` |
| Evolucion (EVOs) | `desarrollo/evolucion/` |
| Backlog (pedidos/respuestas entre roles) | `desarrollo/backlog/` |
| Automations (contrato) | `desarrollo/automations/` |

## Relacion con SPEC_PIN

Cada repo de codigo tiene un archivo `SPEC_PIN` en su raiz que declara la version del spec-hub que implementa. `este_proyecto/` puede contener el historial de bumps y notas de migracion entre versiones:

```
este_proyecto/
  migracion-specs-v0.1.0-a-v0.2.0.md   <- Que cambios de specs requirieron cambios de codigo
  migracion-specs-v0.2.0-a-v0.3.0.md
```

El spec-hub tambien tiene `este_proyecto/`, pero su `SPEC_PIN` es la version que **publica** (no la que consume).

## Al iniciar el proyecto

1. Identifica si este repo es spec-hub o repo de codigo.
2. Borra los ejemplos de arriba que no apliquen.
3. Llena solo lo que es **unico de este repo** y no viajaria si clonas el starter para otro producto del ecosistema.
4. Mantene la estructura liviana: si un runbook es de 10 lineas, no necesita un archivo separado.
