import fs from 'node:fs';
import path from 'node:path';

/**
 * Resuelve la raíz documental SDD.
 * Prioridad: SDD_DOCS_ROOT → documentacion/ → documentacion_tas_2026/
 */
export function resolveDocsRoot(cwd = process.cwd()) {
  const fromEnv = process.env.SDD_DOCS_ROOT;
  if (fromEnv && fromEnv.trim()) {
    const resolved = path.resolve(cwd, fromEnv.trim());
    if (!fs.existsSync(resolved)) {
      throw new Error(
        `SDD_DOCS_ROOT no existe: ${resolved} (cwd=${cwd})`
      );
    }
    return resolved;
  }

  const candidates = ['documentacion', 'documentacion_tas_2026'];
  for (const name of candidates) {
    const candidate = path.resolve(cwd, name);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      return candidate;
    }
  }

  throw new Error(
    `No se encontró raíz documental. Definí SDD_DOCS_ROOT o creá documentacion/ o documentacion_tas_2026/ bajo ${cwd}`
  );
}

export function productoPath(docsRoot, fileName) {
  return path.join(docsRoot, 'producto', fileName);
}

export function desarrolloPath(docsRoot, ...parts) {
  return path.join(docsRoot, 'desarrollo', ...parts);
}
