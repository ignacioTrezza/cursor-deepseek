import fs from 'node:fs';
import path from 'node:path';
import {
  firstColumnValue,
  parseMarkdownTables,
  readFileUtf8,
  rowToObject,
  stripMd,
} from '../parse-tables.js';
import { desarrolloPath } from '../docs-root.js';

/**
 * Lista INT-* desde desarrollo/comunicacion-<servicio>/pendientes-integracion.md
 * Ignora desarrollo/comunicacion/_plantilla/
 */
export function listPendingIntegrations(docsRoot, { status, servicio } = {}) {
  const desarrolloDir = path.join(docsRoot, 'desarrollo');
  if (!fs.existsSync(desarrolloDir)) {
    return {
      found: false,
      error: 'desarrollo/ no encontrado',
      path: desarrolloDir,
      items: [],
    };
  }

  const serviceFilter = servicio
    ? String(servicio).trim().toLowerCase().replace(/^comunicacion-/, '')
    : null;
  const statusFilter = status ? String(status).trim().toLowerCase() : null;

  const entries = fs.readdirSync(desarrolloDir, { withFileTypes: true });
  const items = [];

  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    if (!ent.name.startsWith('comunicacion-')) continue;
    if (ent.name === 'comunicacion' || ent.name.includes('_plantilla')) continue;

    const svc = ent.name.replace(/^comunicacion-/, '');
    if (serviceFilter && svc.toLowerCase() !== serviceFilter) continue;

    const filePath = path.join(desarrolloDir, ent.name, 'pendientes-integracion.md');
    if (!fs.existsSync(filePath)) continue;

    const tables = parseMarkdownTables(readFileUtf8(filePath));
    for (const table of tables) {
      for (const row of table.rows) {
        const id = firstColumnValue(row);
        if (!/^INT-\d+/i.test(id)) continue;

        const data = rowToObject(row, table.headers);
        const cells = row._cells || [];
        const estado =
          stripMd(
            data.estado ||
              cells[cells.length - 1] ||
              ''
          );

        if (
          statusFilter &&
          !estado.toLowerCase().includes(statusFilter)
        ) {
          continue;
        }

        items.push({
          id: id.toUpperCase(),
          servicio: svc,
          necesidad: stripMd(cells[1] || data.tema__necesidad_del_frontend || data.necesidad || ''),
          srs: stripMd(cells[2] || data.requisito_srs || data.srs || ''),
          bloqueante: stripMd(cells[3] || data.bloqueante_para_etapa_1 || data.bloqueante || ''),
          estado,
          path: filePath,
          columns: data,
        });
      }
    }
  }

  // También soportar plantilla starter si alguien clonó como hermana vacía — no.
  // Si no hay comunicacion-* pero sí comunicacion/_plantilla no listamos.

  return {
    found: items.length > 0,
    count: items.length,
    filters: { status: status || null, servicio: servicio || null },
    items,
    searchedUnder: desarrolloPath(docsRoot),
    error: items.length ? undefined : 'No se encontraron filas INT-* (¿existe comunicacion-<servicio>/?)',
  };
}
