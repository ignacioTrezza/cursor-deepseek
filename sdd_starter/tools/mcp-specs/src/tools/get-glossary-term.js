import fs from 'node:fs';
import {
  firstColumnValue,
  parseMarkdownTables,
  readFileUtf8,
  rowToObject,
  stripMd,
} from '../parse-tables.js';
import { productoPath } from '../docs-root.js';

export function getGlossaryTerm(docsRoot, term) {
  const filePath = productoPath(docsRoot, 'GLOSARIO-DOMINIO.md');
  if (!fs.existsSync(filePath)) {
    return {
      found: false,
      term,
      error: 'GLOSARIO-DOMINIO.md no encontrado',
      path: filePath,
      matches: [],
    };
  }

  const needle = String(term || '').trim().toLowerCase();
  if (!needle) {
    return {
      found: false,
      term,
      error: 'term vacío',
      path: filePath,
      matches: [],
    };
  }

  const tables = parseMarkdownTables(readFileUtf8(filePath));
  const matches = [];

  for (const table of tables) {
    for (const row of table.rows) {
      const name = firstColumnValue(row);
      const blob = (row._cells || []).join(' ').toLowerCase();
      if (
        name.toLowerCase().includes(needle) ||
        blob.includes(needle)
      ) {
        const data = rowToObject(row, table.headers);
        const cells = row._cells || [];
        matches.push({
          term: stripMd(cells[0] || name),
          definition: stripMd(cells[1] || ''),
          notes: stripMd(cells[2] || ''),
          columns: data,
        });
      }
    }
  }

  return {
    found: matches.length > 0,
    term,
    path: filePath,
    matches,
    error: matches.length ? undefined : 'Sin coincidencias en el glosario',
  };
}
