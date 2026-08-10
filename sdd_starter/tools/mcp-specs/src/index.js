#!/usr/bin/env node
/**
 * sdd-specs — MCP stdio de lectura de especificaciones SDD.
 * Env: SDD_DOCS_ROOT (path a documentacion/ o documentacion_tas_2026/)
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { resolveDocsRoot } from './docs-root.js';
import { getRequirement } from './tools/get-requirement.js';
import { getGlossaryTerm } from './tools/get-glossary-term.js';
import { listPendingIntegrations } from './tools/list-pending-integrations.js';
import { getContract } from './tools/get-contract.js';
import { getTraceabilityRow } from './tools/get-traceability-row.js';

function jsonResult(payload) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function getDocsRootSafe() {
  try {
    return { ok: true, docsRoot: resolveDocsRoot() };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  }
}

const server = new McpServer({
  name: 'sdd-specs',
  version: '1.0.0',
});

server.tool(
  'get_requirement',
  'Obtiene un requisito del SRS por ID (SRS-RQF-*, SRS-RQNF-*, SRS-RN-*). Solo lectura; no inventa specs.',
  { id: z.string().describe('Ej. SRS-RQF-001') },
  async ({ id }) => {
    const root = getDocsRootSafe();
    if (!root.ok) return jsonResult({ found: false, error: root.error });
    return jsonResult(getRequirement(root.docsRoot, id));
  }
);

server.tool(
  'get_glossary_term',
  'Busca términos en GLOSARIO-DOMINIO.md (substring, case-insensitive). Puede devolver varios matches.',
  { term: z.string().describe('Texto a buscar, ej. cobertura, JCI, ACME') },
  async ({ term }) => {
    const root = getDocsRootSafe();
    if (!root.ok) return jsonResult({ found: false, error: root.error });
    return jsonResult(getGlossaryTerm(root.docsRoot, term));
  }
);

server.tool(
  'list_pending_integrations',
  'Lista filas INT-* desde desarrollo/comunicacion-<servicio>/pendientes-integracion.md',
  {
    status: z
      .string()
      .optional()
      .describe('Filtro opcional por Estado (substring), ej. Abierto'),
    servicio: z
      .string()
      .optional()
      .describe('Filtro opcional de contraparte, ej. backend'),
  },
  async ({ status, servicio }) => {
    const root = getDocsRootSafe();
    if (!root.ok) return jsonResult({ found: false, error: root.error });
    return jsonResult(
      listPendingIntegrations(root.docsRoot, { status, servicio })
    );
  }
);

server.tool(
  'get_contract',
  'Obtiene una fila API-* de producto/CONTRATO-API.md. Solo lectura.',
  { id: z.string().describe('Ej. API-001') },
  async ({ id }) => {
    const root = getDocsRootSafe();
    if (!root.ok) return jsonResult({ found: false, error: root.error });
    return jsonResult(getContract(root.docsRoot, id));
  }
);

server.tool(
  'get_traceability_row',
  'Busca filas en desarrollo/matriz-trazabilidad.md que mencionen un ID (SRS-*, INT-*, API-*, EVO-*). Solo lectura.',
  {
    id: z
      .string()
      .describe('Ej. SRS-RQF-001, INT-001, API-001 o EVO-2026-07-22-…'),
  },
  async ({ id }) => {
    const root = getDocsRootSafe();
    if (!root.ok) return jsonResult({ found: false, error: root.error });
    return jsonResult(getTraceabilityRow(root.docsRoot, id));
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
