import fs from 'node:fs';

/**
 * Parsea tablas Markdown pipe.
 * Devuelve { headers: string[], rows: Record<string,string>[] }[]
 */
export function parseMarkdownTables(markdown) {
  const lines = markdown.split(/\r?\n/);
  const tables = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!isTableRow(line)) {
      i += 1;
      continue;
    }

    const headerCells = splitRow(line);
    const next = lines[i + 1] || '';
    if (!isSeparatorRow(next)) {
      i += 1;
      continue;
    }

    const headers = headerCells.map(normalizeHeader);
    i += 2;
    const rows = [];

    while (i < lines.length && isTableRow(lines[i]) && !isSeparatorRow(lines[i])) {
      const cells = splitRow(lines[i]);
      const row = {};
      headers.forEach((h, idx) => {
        row[h] = (cells[idx] ?? '').trim();
      });
      // También exponer por índice estable
      row._cells = cells.map((c) => c.trim());
      rows.push(row);
      i += 1;
    }

    tables.push({ headers, rows });
  }

  return tables;
}

export function readFileUtf8(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

export function firstColumnValue(row) {
  if (row._cells && row._cells.length) return stripMd(row._cells[0]);
  const keys = Object.keys(row).filter((k) => k !== '_cells');
  return keys.length ? stripMd(row[keys[0]] || '') : '';
}

export function stripMd(text) {
  return String(text || '')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .trim();
}

function isTableRow(line) {
  const t = line.trim();
  return t.startsWith('|') && t.includes('|');
}

function isSeparatorRow(line) {
  const t = line.trim();
  return /^\|[\s|:-]+\|$/.test(t);
}

function splitRow(line) {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|')) t = t.slice(0, -1);
  return t.split('|').map((c) => c.trim());
}

function normalizeHeader(h) {
  return stripMd(h)
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_áéíóúñ]/gi, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '') || 'col';
}

/**
 * Busca una fila cuyo primer valor (o columna id) matchee el id (case-insensitive).
 */
export function findRowById(tables, id) {
  const needle = String(id || '').trim().toUpperCase();
  if (!needle) return null;

  for (const table of tables) {
    for (const row of table.rows) {
      const first = firstColumnValue(row).toUpperCase();
      if (first === needle) {
        return { row, headers: table.headers };
      }
      // Algunas tablas ponen el ID en columna "id" / "id_api"
      for (const key of ['id', 'id_api', 'id_int']) {
        if (row[key] && stripMd(row[key]).toUpperCase() === needle) {
          return { row, headers: table.headers };
        }
      }
    }
  }
  return null;
}

export function rowToObject(row, headers) {
  const out = {};
  for (const h of headers) {
    if (h && row[h] !== undefined) out[h] = stripMd(row[h]);
  }
  if (row._cells) {
    out._raw_cells = row._cells.map(stripMd);
  }
  return out;
}
