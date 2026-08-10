#!/usr/bin/env node
/**
 * validate-ids.mjs — L4 hard gate
 *
 * Verifica que todo ID SRS-* / API-* referenciado en código o docs exista
 * en los documentos fuente (producto/SRS.md, producto/CONTRATO-*.md, etc.).
 *
 * Uso: node tools/validate-ids.mjs [--base=origin/main] [--spec-version=X.Y.Z] [--specs-url=https://...]
 *   --base          Rama base contra la cual diffear (default: origin/main)
 *   --spec-version  Versión de specs pinneada (lee SPEC_PIN si no se pasa)
 *   --specs-url     URL a ids.json deployado (static site). Si se pasa, no lee producto/ local.
 *
 * Exit 0 = OK, 1 = IDs huérfanos encontrados.
 */

import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const args = process.argv.slice(2);
const baseArg = args.find(a => a.startsWith('--base='));
const BASE = baseArg ? baseArg.split('=')[1] : 'origin/main';
const versionArg = args.find(a => a.startsWith('--spec-version='));
const SPEC_VERSION = versionArg ? versionArg.split('=')[1] : readSpecPin();
const urlArg = args.find(a => a.startsWith('--specs-url='));
const SPECS_URL = urlArg ? urlArg.split('=')[1] : null;

const PRODUCTO_DIR = resolve(ROOT, 'documentacion/producto');
const COMUNICACION_DIR = resolve(ROOT, 'documentacion/desarrollo');

// ── Helpers ──────────────────────────────────────────────────────────────────

function fail(msg) {
  console.error(`\x1b[31m[FAIL]\x1b[0m ${msg}`);
  process.exitCode = 1;
}

function warn(msg) {
  console.error(`\x1b[33m[WARN]\x1b[0m ${msg}`);
}

function ok(msg) {
  console.log(`\x1b[32m[OK]\x1b[0m ${msg}`);
}

function readSpecPin() {
  const pinPath = resolve(ROOT, 'SPEC_PIN');
  if (existsSync(pinPath)) {
    return readFileSync(pinPath, 'utf-8').trim();
  }
  return null;
}

/** Extrae IDs con sus prefijos de un texto */
function extractIds(text) {
  const ids = new Set();
  const re = /\b(SRS-(?:RQF|RQNF|RN)-\d{3}|API-\d{3}|INT-\d{3})\b/g;
  for (const m of text.matchAll(re)) ids.add(m[0]);
  return ids;
}

/** Junta todos los IDs definidos en producto/ (SRS.md, CONTRATO-*.md, PRD.md) */
function collectDefinedIds() {
  const defined = new Set();

  // SRS.md
  const srsPath = resolve(PRODUCTO_DIR, 'SRS.md');
  if (existsSync(srsPath)) {
    const content = readFileSync(srsPath, 'utf-8');
    for (const id of extractIds(content)) defined.add(id);
  }

  // PRD.md
  const prdPath = resolve(PRODUCTO_DIR, 'PRD.md');
  if (existsSync(prdPath)) {
    const content = readFileSync(prdPath, 'utf-8');
    for (const id of extractIds(content)) defined.add(id);
  }

  // CONTRATO-*.md
  const contratoFiles = findFiles(PRODUCTO_DIR, /^CONTRATO-.+\.md$/);
  for (const f of contratoFiles) {
    const content = readFileSync(resolve(PRODUCTO_DIR, f), 'utf-8');
    for (const id of extractIds(content)) defined.add(id);
  }

  // comunicación
  const comFiles = findFiles(COMUNICACION_DIR, /^pendientes-integracion\.md$/);
  for (const f of comFiles) {
    const content = readFileSync(resolve(COMUNICACION_DIR, f), 'utf-8');
    for (const id of extractIds(content)) defined.add(id);
  }

  return defined;
}

function findFiles(dirPath, pattern) {
  const results = [];
  try {
    const entries = execSync(`ls -R "${dirPath}"`, { cwd: ROOT, encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] });
    return entries.split('\n').filter(f => pattern.test(basename(f)));
  } catch {
    return [];
  }
}

function getChangedFiles() {
  try {
    const out = execSync(`git diff --name-only ${BASE}...HEAD`, {
      cwd: ROOT,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return out.trim().split('\n').filter(Boolean);
  } catch {
    warn(`No se pudo diffear contra ${BASE}; verificando todos los archivos.`);
    try {
      const out = execSync('git ls-files', { cwd: ROOT, encoding: 'utf-8' });
      return out.trim().split('\n').filter(Boolean);
    } catch {
      return [];
    }
  }
}

/** Descarga ids.json desde un static site (array de strings o array de {id,file}). */
async function fetchSpecsUrl(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      fail(`Fetch ${url} → HTTP ${res.status}`);
      return new Set();
    }
    const data = await res.json();
    if (!Array.isArray(data)) {
      fail(`ids.json no es un array: ${url}`);
      return new Set();
    }
    const ids = new Set();
    for (const item of data) {
      ids.add(typeof item === 'string' ? item : item.id);
    }
    return ids;
  } catch (err) {
    fail(`Fetch ${url} → ${err.message}`);
    return new Set();
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

(async () => {
  console.log(`[SDD] validate-ids — base=${BASE}${SPEC_VERSION ? ` spec-version=${SPEC_VERSION}` : ''}${SPECS_URL ? ` url=${SPECS_URL}` : ''}\n`);

  let definedIds;
  if (SPECS_URL) {
    definedIds = await fetchSpecsUrl(SPECS_URL);
    console.log(`IDs via specs-url: ${definedIds.size}`);
  } else {
    definedIds = collectDefinedIds();
    console.log(`IDs definidos en producto/: ${definedIds.size}`);
  }

  const changedFiles = getChangedFiles();
  let errors = 0;

  for (const file of changedFiles) {
    const absPath = resolve(ROOT, file);
    if (!existsSync(absPath)) continue;

    // Solo revisar archivos de código y docs de desarrollo (no producto/)
    if (file.startsWith('documentacion/producto/')) continue;
    if (file.startsWith('.cursor/')) continue;
    if (file.startsWith('.github/')) continue;
    if (file.startsWith('node_modules/')) continue;

    const content = readFileSync(absPath, 'utf-8');
    const refs = extractIds(content);

    for (const id of refs) {
      if (!definedIds.has(id)) {
        // INT-* pueden no estar definidos aún (son pendientes)
        if (id.startsWith('INT-')) {
          warn(`INT referenciado pero no encontrado en docs: ${id} (${file}) — ¿falta crear el pendiente?`);
          continue;
        }
        fail(`ID referenciado pero NO definido en producto/: ${id} (${file})`);
        errors++;
      }
    }
  }

  console.log('');
  if (errors > 0) {
    console.error(`\x1b[31m${errors} ID(s) huérfano(s).\x1b[0m`);
    console.error('Verificá que los IDs existan en producto/SRS.md, CONTRATO-*.md o comunicación.');
    process.exit(1);
  } else {
    ok('Todos los IDs referenciados existen en la documentación de producto.');
    process.exit(0);
  }
})();
