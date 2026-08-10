import fs from 'node:fs';
import path from 'node:path';
import {
  findRowById,
  parseMarkdownTables,
  readFileUtf8,
  rowToObject,
  stripMd,
} from '../parse-tables.js';

const API_ID_RE = /^API-\d+$/i;
const CONTRATO_RE = /^CONTRATO-.+\.md$/i;

function findContratoFiles(productoDir) {
  try {
    return fs.readdirSync(productoDir).filter(f => CONTRATO_RE.test(f));
  } catch {
    return [];
  }
}

export function getContract(docsRoot, id) {
  const normalized = String(id || '').trim();

  if (!API_ID_RE.test(normalized)) {
    return {
      found: false,
      id: normalized,
      error: 'id inválido; esperaba API-NNN',
    };
  }

  const productoDir = path.join(docsRoot, 'producto');
  const contratoFiles = findContratoFiles(productoDir);

  if (!contratoFiles.length) {
    return {
      found: false,
      id: normalized.toUpperCase(),
      error: 'No se encontraron archivos CONTRATO-*.md en producto/',
    };
  }

  for (const fileName of contratoFiles) {
    const filePath = path.join(productoDir, fileName);
    const tables = parseMarkdownTables(readFileUtf8(filePath));
    const hit = findRowById(tables, normalized);
    if (hit) {
      const data = rowToObject(hit.row, hit.headers);
      const cells = hit.row._cells || [];
      return {
        found: true,
        id: stripMd(cells[0] || normalized).toUpperCase(),
        dominio: stripMd(cells[1] || data.dominio || ''),
        endpoint: stripMd(cells[2] || data.endpoint || ''),
        metodo: stripMd(cells[3] || data.metodo || data.método || ''),
        request: stripMd(cells[4] || data.request || ''),
        response: stripMd(cells[5] || data.response || ''),
        errores: stripMd(cells[6] || data.errores || ''),
        observaciones: stripMd(cells[7] || data.observaciones || data.obs || ''),
        columns: data,
        path: filePath,
      };
    }
  }

  return {
    found: false,
    id: normalized.toUpperCase(),
    error: `API-* no encontrado en los contratos escaneados (${contratoFiles.join(', ')}). ¿Aún sin promover?`,
  };
}
