#!/usr/bin/env node
/**
 * validate-version-header.mjs — L4 hard gate
 *
 * Verifica que los archivos en producto/ tengan cabecera Version con formato
 * SemVer válido. Si se usa con --base, verifica que los archivos modificados
 * hayan incrementado su versión respecto a la base.
 *
 * Uso: node tools/validate-version-header.mjs [--base=origin/main]
 *
 * Exit 0 = OK, 1 = versión faltante, inválida o sin bump.
 */

import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const args = process.argv.slice(2);
const baseArg = args.find(a => a.startsWith('--base='));
const BASE = baseArg ? baseArg.split('=')[1] : null;

const PRODUCTO_DIR = resolve(ROOT, 'documentacion/producto');

// Archivos de producto que DEBEN tener Version
const REQUIRED_FILES = [
  'SRS.md',
  'PRD.md',
  'GLOSARIO-DOMINIO.md',
  'ARQUITECTURA-DISENO.md',
];

// Contratos también deben tener Version
const CONTRATO_PATTERN = /^CONTRATO-.+\.md$/;

// ── Helpers ──────────────────────────────────────────────────────────────────

function fail(msg) {
  console.error(`\x1b[31m[FAIL]\x1b[0m ${msg}`);
  process.exitCode = 1;
}

function ok(msg) {
  console.log(`\x1b[32m[OK]\x1b[0m ${msg}`);
}

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;

function parseSemVer(v) {
  const m = v.match(SEMVER_RE);
  if (!m) return null;
  return { major: parseInt(m[1]), minor: parseInt(m[2]), patch: parseInt(m[3]), raw: v };
}

function cmpSemVer(a, b) {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  return a.patch - b.patch;
}

/** Extrae Version de la cabecera de un archivo MD */
function extractVersion(content) {
  const re = /^-\s*Version:\s*(.+)$/m;
  const m = content.match(re);
  return m ? m[1].trim() : null;
}

/** Obtiene el contenido de un archivo en la rama base */
function getBaseContent(filePath) {
  if (!BASE) return null;
  try {
    const rel = filePath.replace(ROOT, '').replace(/^[/\\]/, '').replace(/\\/g, '/');
    return execSync(`git show ${BASE}:"${rel}"`, {
      cwd: ROOT,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  } catch {
    // Archivo no existe en base (es nuevo)
    return null;
  }
}

function getChangedProductFiles() {
  if (!BASE) return REQUIRED_FILES;
  try {
    const out = execSync(`git diff --name-only ${BASE}...HEAD`, {
      cwd: ROOT,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const changed = out.trim().split('\n').filter(f => f.startsWith('documentacion/producto/'));
    return changed.map(f => f.replace('documentacion/producto/', ''));
  } catch {
    return REQUIRED_FILES;
  }
}

function listProductFiles() {
  try {
    const out = execSync('ls', { cwd: PRODUCTO_DIR, encoding: 'utf-8' });
    return out.trim().split('\n').filter(f => f.endsWith('.md'));
  } catch {
    return [];
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

console.log(`[SDD] validate-version-header${BASE ? ` — base=${BASE}` : ''}\n`);

let errors = 0;
const allFiles = listProductFiles();

// 1. Verificar que archivos requeridos tengan Version válida
for (const fileName of REQUIRED_FILES) {
  const filePath = resolve(PRODUCTO_DIR, fileName);
  if (!existsSync(filePath)) {
    // PRD.md es opcional según el proyecto
    if (fileName === 'PRD.md') continue;
    warn(`${fileName} no existe en producto/.`);
    continue;
  }
  const content = readFileSync(filePath, 'utf-8');
  const version = extractVersion(content);
  if (!version) {
    fail(`${fileName}: falta cabecera "Version:"`);
    errors++;
    continue;
  }
  const parsed = parseSemVer(version);
  if (!parsed) {
    fail(`${fileName}: Version="${version}" no es SemVer válido (MAJOR.MINOR.PATCH)`);
    errors++;
    continue;
  }
  ok(`${fileName}: Version=${version}`);
}

// 2. Verificar contratos
for (const fileName of allFiles) {
  if (!CONTRATO_PATTERN.test(fileName)) continue;
  const filePath = resolve(PRODUCTO_DIR, fileName);
  const content = readFileSync(filePath, 'utf-8');
  const version = extractVersion(content);
  if (!version) {
    fail(`${fileName}: falta cabecera "Version:"`);
    errors++;
    continue;
  }
  const parsed = parseSemVer(version);
  if (!parsed) {
    fail(`${fileName}: Version="${version}" no es SemVer válido`);
    errors++;
    continue;
  }
  ok(`${fileName}: Version=${version}`);
}

// 3. Si hay base, verificar bump en archivos modificados
if (BASE) {
  const changed = getChangedProductFiles();
  const changedRequired = changed.filter(f =>
    REQUIRED_FILES.includes(f) || CONTRATO_PATTERN.test(f)
  );

  if (changedRequired.length > 0) {
    console.log(`\nArchivos de producto modificados: ${changedRequired.join(', ')}`);

    for (const fileName of changedRequired) {
      const filePath = resolve(PRODUCTO_DIR, fileName);
      if (!existsSync(filePath)) continue;

      const currentContent = readFileSync(filePath, 'utf-8');
      const baseContent = getBaseContent(filePath);

      const currentVersion = extractVersion(currentContent);
      const baseVersion = baseContent ? extractVersion(baseContent) : null;

      if (!currentVersion) continue;

      if (!baseVersion) {
        ok(`${fileName}: archivo nuevo con Version=${currentVersion}`);
        continue;
      }

      if (currentVersion === baseVersion) {
        // Mismo contenido = mismo archivo, sin cambios reales
        if (currentContent === baseContent) {
          ok(`${fileName}: sin cambios de contenido.`);
          continue;
        }
        fail(`${fileName}: contenido modificado pero Version sigue en ${currentVersion}. ¿Falta bump?`);
        errors++;
        continue;
      }

      const current = parseSemVer(currentVersion);
      const base = parseSemVer(baseVersion);
      if (current && base) {
        if (cmpSemVer(current, base) <= 0) {
          fail(`${fileName}: Version ${currentVersion} no es mayor que ${baseVersion} (base).`);
          errors++;
        } else {
          ok(`${fileName}: Version ${baseVersion} → ${currentVersion} (bump OK)`);
        }
      }
    }
  }
}

console.log('');
if (errors > 0) {
  console.error(`\x1b[31m${errors} error(es) de versionado.\x1b[0m`);
  console.error('Política de bump: PATCH=claridad, MINOR=requisito nuevo compatible, MAJOR=breaking.');
  process.exit(1);
} else {
  ok('Todos los archivos de producto tienen Version válida.');
  process.exit(0);
}
