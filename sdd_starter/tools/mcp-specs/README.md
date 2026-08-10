# MCP `sdd-specs` — consulta de specs SDD por ID

Servidor MCP **stdio** (solo lectura) que expone requisitos, glosario, pendientes `INT-*` y filas `API-*` sin cargar Markdown entero en el contexto del agente.

## Tools

| Tool | Parámetros | Fuente |
|------|------------|--------|
| `get_requirement` | `id` (`SRS-RQF-*` / `SRS-RQNF-*` / `SRS-RN-*`) | `producto/SRS.md` |
| `get_glossary_term` | `term` (substring) | `producto/GLOSARIO-DOMINIO.md` |
| `list_pending_integrations` | `status?`, `servicio?` | `desarrollo/comunicacion-<svc>/pendientes-integracion.md` |
| `get_contract` | `id` (`API-*`) | `producto/CONTRATO-API.md` |
| `get_traceability_row` | `id` (`SRS-*` / `INT-*` / `API-*` / `EVO-*`) | `desarrollo/matriz-trazabilidad.md` |

Si no hay match: `{ "found": false, ... }` — **nunca inventa** specs.

## Requisitos

- Node.js ≥ 22
- `npm install` dentro de este directorio (una vez)

## Configuración Cursor

### Starter (cwd = raíz del starter)

`.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "sdd-specs": {
      "command": "node",
      "args": ["tools/mcp-specs/src/index.js"],
      "env": { "SDD_DOCS_ROOT": "documentacion" }
    }
  }
}
```

### Repo TAS (cwd = raíz del monorepo)

`.cursor/mcp.json` en la raíz del workspace:

```json
{
  "mcpServers": {
    "sdd-specs": {
      "command": "node",
      "args": ["sdd_starter/tools/mcp-specs/src/index.js"],
      "env": { "SDD_DOCS_ROOT": "documentacion_tas_2026" }
    }
  }
}
```

Tras guardar: **Cursor → Settings → MCP** y reiniciar el server (o recargar la ventana) hasta ver el punto verde.

## Variable de entorno

| Env | Rol |
|-----|-----|
| `SDD_DOCS_ROOT` | Path a la carpeta que contiene `producto/` y `desarrollo/`. Relativo al cwd o absoluto. |

Fallback si no hay env: `documentacion/` o `documentacion_tas_2026/` bajo el cwd.

## Smoke (sin protocolo MCP)

Desde la raíz del repo TAS:

```cmd
set SDD_DOCS_ROOT=documentacion_tas_2026
node sdd_starter\tools\mcp-specs\src\smoke.js
```

O desde este directorio: `npm run smoke` (usa el mismo default TAS si no hay env).

## Límites (v1.1)

- Solo lectura.
- Solo tablas Markdown pipe (`| ... |`).
- No escribe INT/EVO (usar commands/skills).
- No indexa prosa fuera de tablas.
- Ignora `desarrollo/comunicacion/_plantilla/`.
- Fuera de alcance: escritura MCP, Figma, packaging multi-repo.
