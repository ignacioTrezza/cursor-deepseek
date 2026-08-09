# ADR-006: Proteccion de seeds y no-extraccion del Doc-Viewer

**Fecha:** 2026-08-08
**Estado:** Aceptado
**Decisores:** Ignacio

---

## Contexto

En la version 0.2.1 del portal seed se intento extraer los componentes del Doc-Viewer (`DocViewer`, `DocSidebar`, `DocContent`, `DocWelcome`, `FlowMaker`) a un paquete npm `@sdd/doc-viewer`. Se creo una carpeta `SDD/sdd-doc-viewer/` y se modificaron los archivos del portal seed para importar desde ese paquete.

El cambio fue revertido porque:

1. **Se edito el seed directamente**, violando la regla `sdd-seed-proteccion.mdc` que exige hacer cambios primero en una instalacion local con build exitoso.
2. **No hubo ADR ni EVO previo** que justificara la extraccion. Fue un cambio sin documentar.
3. **Contradice ADR-005**, que ya decidio explicitamente que el Doc-Viewer **vive en el portal** como rutas `/[eco]/[proyecto]/docs` y se parametriza por proyecto via `doc-viewer.config.json`.

La reversión dejo el portal seed limpio (componentes embebidos en `src/components/docs/`) pero expuso la necesidad de formalizar protecciones y clarificar la arquitectura.

## Decision

Establecer dos principios arquitectonicos:

### 1. El Doc-Viewer es indivisible del SDD Portal

No se extrae a paquete separado. Las razones ya fueron establecidas en ADR-005:

- No duplicar servidores Express por proyecto. El portal es la ventana unica.
- Las operaciones de escritura crean PRs via GitHub API contra el repo del proyecto.
- La parametrizacion por proyecto se logra con `doc-viewer.config.json`, no con un paquete npm.

Cualquier future intento de extraer el Doc-Viewer debe pasar por un nuevo ADR que refute ADR-005 y este ADR-006, demostrando que las condiciones cambiaron.

### 2. Ambos seeds tienen proteccion equivalente

El seed del portal (`sdd-portal_seed/`) ya tenia regla `sdd-seed-proteccion.mdc`. El seed del starter (`sdd-starter_seed/`) no la tenia. A partir de esta version, ambos seeds tienen reglas de proteccion con el mismo contenido:

- Nunca editar el seed directamente.
- Hacer el cambio en una instalacion local, verificar build, luego copiar al seed.
- El seed no debe contener referencias a proyectos de dominio concreto.

## Consecuencias

- Cualquier cambio futuro a cualquiera de los dos seeds requiere: instalacion local → build exitoso → copia al seed.
- No se crearan paquetes npm `@sdd/*` a partir de componentes del portal sin un ADR que lo justifique.
- El starter ahora tambien tiene `.cursor/rules/sdd-seed-proteccion.mdc`.

---

## FAQ: dudas frecuentes sobre la arquitectura SDD

Estas preguntas surgieron durante la discusion de este ADR y quedan formalizadas aca.

### ¿Siempre hay que clonar sdd-starter para un proyecto con doc-viewer?

**No.** El Doc-Viewer esta en el **portal**, no en el starter. El starter se clona cuando un proyecto necesita gobernanza SDD completa: rules Cursor, skills, MCP `sdd-specs`, CI scripts, y plantillas de documentacion. El `doc-viewer.config.json` que incluye el starter es lo unico que el portal necesita de ese proyecto para renderizar sus docs.

Un proyecto puede tener `doc-viewer.config.json` sin tener el starter completo si solo quiere que el portal lea su documentacion. Pero en la practica, el starter es la forma recomendada de obtener tanto la config del viewer como las herramientas de gobernanza.

### ¿Un solo starter maneja toda la organizacion?

**No.** El seed (`SDD/sdd-starter_seed/`) es la plantilla maestra. Cada proyecto que adopta SDD se bootstrapea desde esa plantilla con `tools/bootstrap-sdd.mjs`. Cada proyecto resultante tiene su propia copia independiente de `.cursor/`, `tools/`, `documentacion/`, y su propio `.sdd-version`.

El seed no se trabaja directamente. Se versiona, se mejora, y los proyectos derivados se actualizan con `tools/upgrade-sdd.mjs`.

### ¿El MCP sdd-specs se necesita para todos los proyectos?

**Si.** Viene incluido en el starter (`tools/mcp-specs/`) y se configura en `.cursor/mcp.json`. Todo proyecto que se bootstrapea desde el starter lo recibe. Es el mecanismo por el cual los agentes Cursor consultan requisitos, glosario, contratos y matriz de trazabilidad desde el contexto local del proyecto.

Si un proyecto no necesita specs (ej. un proyecto puramente operativo), puede no usar el MCP, pero el starter lo incluye por defecto.

### ¿Un subproyecto grande puede tener su propio doc-viewer?

**No necesita uno propio.** Si un subproyecto tiene entidad suficiente para tener documentacion independiente, se **registra como proyecto separado** en el `registry.json` del portal. El portal ya lo visualiza con el mismo Doc-Viewer, leyendo su `doc-viewer.config.json`.

Ejemplo concreto: si `MELI` tiene `meli-front` y `meli-back`, ambos se registran como proyectos en el ecosistema `GrupoMARAscg`. El portal muestra los docs de cada uno en `/[eco]/[proyecto]/docs`. Cada uno tiene su propio `doc-viewer.config.json` con sus patrones de ID y branding especificos. No hay codigo duplicado.

### Pendiente para v0.4.0: orquestacion multi-proyecto

El `bootstrap-sdd.mjs` actual bootstrapea UN proyecto individual. No existe hoy una herramienta que orqueste el registro multiple en el `registry.json` del portal, la creacion de `comunicacion-<servicio>/` entre pares del ecosistema, ni el git init con CI/CD particular.

Esto se disenara en un ADR y EVO de v0.4.0.
