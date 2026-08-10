import fs from 'node:fs';
import {
  parseMarkdownTables,
  readFileUtf8,
  rowToObject,
  stripMd,
} from '../parse-tables.js';
import { desarrolloPath } from '../docs-root.js';

/**
 * Busca filas en matriz-trazabilidad.md que mencionen el ID pedido
 * (SRS-*, INT-*, API-*, EVO-*) en cualquier celda.
 */
export function getTraceabilityRow(docsRoot, id) {
  const filePath = desarrolloPath(docsRoot, 'matriz-trazabilidad.md');
  if (!fs.existsSync(filePath)) {
    return {
      found: false,
      id,
      error: 'matriz-trazabilidad.md no encontrado',
      path: filePath,
    };
  }

  const normalized = String(id || '').trim();
  if (!normalized) {
    return { found: false, id: '', error: 'id vacío', path: filePath };
  }

  const needle = normalized.toUpperCase();
  const tables = parseMarkdownTables(readFileUtf8(filePath));
  const matches = [];

  for (const table of tables) {
    for (const row of table.rows) {
      const cells = (row._cells || []).map(stripMd);
      const haystack = cells.join(' | ').toUpperCase();
      if (!haystack.includes(needle)) continue;

      const data = rowToObject(row, table.headers);
      matches.push({
        columns: data,
        cells,
        headers: table.headers,
      });
    }
  }

  if (!matches.length) {
    return {
      found: false,
      id: needle,
      error: 'Fila no encontrada en matriz-trazabilidad.md',
      path: filePath,
    };
  }

  return {
    found: true,
    id: needle,
    matches,
    path: filePath,
  };
}
