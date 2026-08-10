#!/usr/bin/env node
/**
 * validate-matriz.mjs — L4 hard gate
 *
 * Verifica que todo ID SRS-* / API-* referenciado en el diff tenga fila en
 * matriz-trazabilidad.md con Estado distinto de "Pendiente".
 *
 * Uso: node tools/validate-matriz.mjs [--base=origin/main] [--strict]
 *   --base   Rama base contra la cual diffear (default: origin/main)
 *   --strict Si está presente, exige también presencia de Evidencia
 *
 * Exit 0 = OK, 1 = hueco encontrado.
 */

import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const args = process.argv.slice(2);
const baseArg = args.find(a => a.startsWith('--base='));
const BASE = baseArg ? baseArg.split('=')[1] : 'origin/main';
const STRICT = args.includes('--strict');

const MATRIZ_PATH = resolve(ROOT, 'documentacion/desarrollo/matriz-trazabilidad.md');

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

/** Extrae IDs SRS-* y API-* de un texto */
function extractIds(text) {
  const srs = new Set();
  const api = new Set();
  const int = new Set();
  const reSRS = /\bSRS-(?:RQF|RQNF|RN)-\d{3}\b/g;
  const reAPI = /\bAPI-\d{3}\b/g;
  const reINT = /\bINT-\d{3}\b/g;
  for (const m of text.matchAll(reSRS)) srs.add(m[0]);
  for (const m of text.matchAll(reAPI)) api.add(m[0]);
  for (const m of text.matchAll(reINT)) int.add(m[0]);
  return { srs, api, int };
}

/** Parsea la matriz de trazabilidad y devuelve Map<id, {estado, evidencia}> */
function parseMatriz(filePath) {
  if (!existsSync(filePath)) {
    fail(`Matriz no encontrada: ${filePath}`);
    return new Map();
  }
  const content = readFileSync(filePath, 'utf-8');
  const rows = new Map();

  // Buscar la tabla de matriz (entre "## Matriz" y "## Registro" o fin)
  const tableMatch = content.match(/## Matriz\n\n\|[^\n]+\n\|[^\n]+\n((?:\|[^\n]+\n)+)/);
  if (!tableMatch) {
    warn('No se encontró la tabla de matriz en formato esperado.');
    return rows;
  }

  const lines = tableMatch[1].trim().split('\n');
  for (const line of lines) {
    const cols = line.split('|').map(c => c.trim()).filter(Boolean);
    if (cols.length < 6) continue;
    const [srsId, intApi, modulo, prueba, evidencia, estado] = cols;
    if (srsId.startsWith('SRS-')) {
      rows.set(srsId, {
        intApi,
        modulo,
        prueba,
        evidencia: evidencia || '',
        estado: (estado || '').toLowerCase(),
      });
    }
  }
  return rows;
}

/** Obtiene archivos modificados en el diff contra BASE */
function getChangedFiles() {
  try {
    const out = execSync(`git diff --name-only ${BASE}...HEAD`, {
      cwd: ROOT,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return out.trim().split('\n').filter(Boolean);
  } catch {
    // Si no hay base (repo nuevo), listar todo
    warn(`No se pudo diffear contra ${BASE}; verificando todos los archivos.`);
    try {
      const out = execSync('git ls-files', { cwd: ROOT, encoding: 'utf-8' });
      return out.trim().split('\n').filter(Boolean);
    } catch {
      return [];
    }
  }
}

/** Determina si un archivo es de código (no doc ni config) */
function isCodeFile(file) {
  const codeExts = ['.js', '.ts', '.tsx', '.jsx', '.py', '.go', '.java', '.cs', '.sql', '.pls', '.pks', '.pkb'];
  const excludeDirs = ['documentacion/', '.cursor/', '.github/', 'node_modules/', '.git/'];
  if (excludeDirs.some(d => file.startsWith(d))) return false;
  if (file.endsWith('.md')) return false;
  if (file.endsWith('.json') && file.includes('package')) return false;
  return codeExts.some(ext => file.endsWith(ext));
}

// ── Main ─────────────────────────────────────────────────────────────────────

console.log(`[SDD] validate-matriz — base=${BASE} strict=${STRICT}\n`);

const changedFiles = getChangedFiles();
const codeFiles = changedFiles.filter(isCodeFile);

if (codeFiles.length === 0) {
  ok('No hay archivos de código modificados; matriz no requiere actualización.');
  process.exit(0);
}

console.log(`Archivos de código modificados: ${codeFiles.length}`);

// Extraer todos los IDs referenciados en los archivos de código modificados
const referencedIds = { srs: new Set(), api: new Set(), int: new Set() };
for (const file of codeFiles) {
  const absPath = resolve(ROOT, file);
  if (!existsSync(absPath)) continue;
  const content = readFileSync(absPath, 'utf-8');
  const ids = extractIds(content);
  for (const id of ids.srs) referencedIds.srs.add(id);
  for (const id of ids.api) referencedIds.api.add(id);
  for (const id of ids.int) referencedIds.int.add(id);
}

const totalRefs = referencedIds.srs.size + referencedIds.api.size + referencedIds.int.size;
if (totalRefs === 0) {
  ok('No se encontraron referencias a SRS-* / API-* / INT-* en los archivos modificados.');
  process.exit(0);
}

console.log(`IDs referenciados en código: SRS=${referencedIds.srs.size} API=${referencedIds.api.size} INT=${referencedIds.int.size}\n`);

// Parsear matriz
const matriz = parseMatriz(MATRIZ_PATH);

let errors = 0;

// Verificar SRS referenciados
for (const id of referencedIds.srs) {
  const row = matriz.get(id);
  if (!row) {
    fail(`SRS referenciado sin fila en matriz: ${id}`);
    errors++;
    continue;
  }
  if (row.estado === 'pendiente') {
    fail(`SRS ${id} está en estado "Pendiente" en la matriz pero se referencia en código.`);
    errors++;
    continue;
  }
  if (row.estado === 'en desarrollo') {
    warn(`SRS ${id} está "En desarrollo". Si el código lo implementa, actualizar estado a "Implementado".`);
  }
  if (STRICT && !row.evidencia) {
    fail(`SRS ${id} no tiene Evidencia registrada (modo --strict).`);
    errors++;
  }
}

// Verificar API referenciados (deben aparecer en columna INT/API de alguna fila)
for (const id of referencedIds.api) {
  const found = [...matriz.values()].some(r => r.intApi === id);
  if (!found) {
    fail(`API referenciado sin fila en matriz: ${id}`);
    errors++;
  }
}

// INTs pueden estar en Pendiente (es normal), solo advertir
for (const id of referencedIds.int) {
  warn(`INT referenciado en código: ${id} — verificar que esté registrado en comunicación o promovido a API.`);
}

console.log('');
if (errors > 0) {
  console.error(`\x1b[31m${errors} error(es) encontrado(s).\x1b[0m`);
  console.error('Actualizá la matriz con skill `actualizar-trazabilidad` o `/actualizar-matriz`.');
  process.exit(1);
} else {
  ok('Todos los SRS/API referenciados tienen trazabilidad.');
  process.exit(0);
}
