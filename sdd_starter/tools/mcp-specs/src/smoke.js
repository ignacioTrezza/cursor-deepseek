#!/usr/bin/env node
/**
 * Smoke sin protocolo MCP: valida parsers contra SDD_DOCS_ROOT.
 * Uso (desde raíz del repo TAS):
 *   set SDD_DOCS_ROOT=documentacion_tas_2026
 *   node sdd_starter/tools/mcp-specs/src/smoke.js
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveDocsRoot } from './docs-root.js';
import { getRequirement } from './tools/get-requirement.js';
import { getGlossaryTerm } from './tools/get-glossary-term.js';
import { listPendingIntegrations } from './tools/list-pending-integrations.js';
import { getContract } from './tools/get-contract.js';
import { getTraceabilityRow } from './tools/get-traceability-row.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Si se invoca desde mcp-specs/, subir al cwd del workspace si hace falta
if (!process.env.SDD_DOCS_ROOT) {
  // Preferir TAS si estamos en monorepo
  process.env.SDD_DOCS_ROOT = 'documentacion_tas_2026';
}

let failed = 0;

function assert(cond, msg) {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    failed += 1;
  } else {
    console.log(`OK:   ${msg}`);
  }
}

try {
  const docsRoot = resolveDocsRoot();
  console.log(`docsRoot = ${docsRoot}`);

  const req = getRequirement(docsRoot, 'SRS-RQF-001');
  assert(req.found === true, `get_requirement SRS-RQF-001 found`);
  assert(
    (req.description || '').length > 10,
    `get_requirement SRS-RQF-001 tiene descripción`
  );

  const gloss = getGlossaryTerm(docsRoot, 'cobertura');
  assert(gloss.found === true, `get_glossary_term "cobertura" found`);
  assert(gloss.matches.length >= 1, `get_glossary_term matches >= 1`);

  const ints = listPendingIntegrations(docsRoot, { servicio: 'backend' });
  assert(ints.found === true, `list_pending_integrations backend found`);
  assert(
    ints.items.some((i) => i.id === 'INT-001'),
    `list_pending_integrations incluye INT-001`
  );

  const api = getContract(docsRoot, 'API-001');
  // En TAS el contrato puede ser esqueleto con TODO — found true si hay fila
  assert(
    api.found === true || api.error?.includes('no encontrado'),
    `get_contract API-001 responde sin crash (found=${api.found})`
  );
  if (api.found) {
    console.log(`OK:   get_contract API-001 → endpoint=${api.endpoint}`);
  } else {
    console.log(`OK:   get_contract API-001 ausente/esqueleto (${api.error})`);
  }

  // Negativo: no inventar
  const missing = getRequirement(docsRoot, 'SRS-RQF-99999');
  assert(missing.found === false, `get_requirement inexistente → found:false`);

  const trace = getTraceabilityRow(docsRoot, 'SRS-RQF-001');
  assert(
    trace.found === true || trace.error?.includes('no encontrado'),
    `get_traceability_row SRS-RQF-001 responde (found=${trace.found})`
  );
  if (trace.found) {
    assert(
      Array.isArray(trace.matches) && trace.matches.length >= 1,
      `get_traceability_row SRS-RQF-001 matches >= 1`
    );
  } else {
    console.log(`OK:   get_traceability_row sin fila aún (${trace.error})`);
  }
} catch (err) {
  console.error(`FAIL: excepción ${err.message || err}`);
  failed += 1;
}

if (failed > 0) {
  console.error(`\nSmoke FAILED (${failed})`);
  process.exit(1);
}

console.log('\nSmoke PASSED');
process.exit(0);
