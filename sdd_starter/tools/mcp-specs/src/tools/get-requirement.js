import fs from 'node:fs';
import {
  findRowById,
  parseMarkdownTables,
  readFileUtf8,
  rowToObject,
  stripMd,
} from '../parse-tables.js';
import { productoPath } from '../docs-root.js';

const SRS_ID_RE = /^SRS-(RQF|RQNF|RN)-\d+$/i;

export function getRequirement(docsRoot, id) {
  const filePath = productoPath(docsRoot, 'SRS.md');
  if (!fs.existsSync(filePath)) {
    return {
      found: false,
      id,
      error: 'SRS.md no encontrado',
      path: filePath,
    };
  }

  const normalized = String(id || '').trim();
  if (!SRS_ID_RE.test(normalized)) {
    return {
      found: false,
      id: normalized,
      error:
        'id inválido; esperaba SRS-RQF-NNN, SRS-RQNF-NNN o SRS-RN-NNN',
      path: filePath,
    };
  }

  const tables = parseMarkdownTables(readFileUtf8(filePath));
  const hit = findRowById(tables, normalized);
  if (!hit) {
    return {
      found: false,
      id: normalized.toUpperCase(),
      error: 'Requisito no encontrado en SRS.md',
      path: filePath,
    };
  }

  const data = rowToObject(hit.row, hit.headers);
  const cells = hit.row._cells || [];
  return {
    found: true,
    id: stripMd(cells[0] || normalized).toUpperCase(),
    description: stripMd(cells[1] || data.descripcion || ''),
    verification: stripMd(cells[2] || data.criterio_de_verificacion || data.métrica || ''),
    columns: data,
    path: filePath,
  };
}
