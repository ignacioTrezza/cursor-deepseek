#!/usr/bin/env node
/**
 * upgrade-sdd.mjs — Actualiza un proyecto SDD a una versión más nueva del starter.
 *
 * Uso: node tools/upgrade-sdd.mjs --source <path> --to <version> [opciones]
 *
 *   --source       Ruta a copia fresca del starter en la versión target (obligatorio).
 *   --to           Versión target SemVer, ej. 0.2.0 (obligatorio).
 *   --dry-run      Previsualiza sin aplicar cambios.
 *   --yes          Aplica safe overlays y merge candidates sin preguntar.
 *                  Los merge candidates se sobrescriben (con backup .bak).
 *   --init         Modo inicialización: crea .sdd-version si no existe.
 *                  Sin --from asume 0.1.0 como base, o usa --from <version>.
 *   --guided       Modo guiado archivo por archivo: incluso safe overlays
 *                  muestran diff y piden confirmación individual.
 *   --from <ver>   Versión de origen para --init (default: 0.1.0).
 *
 * Clasificación de cambios (según CHANGELOG.md del starter):
 *   Safe overlay   → se sobrescribe automáticamente con backup .bak
 *                    (en modo --guided: diff + confirmación archivo por archivo).
 *   Merge candidate → muestra diff y pide confirmación interactiva.
 *   No touch        → nunca se toca (producto, evolución, este_proyecto, etc.).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');

// ── CLI ──────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const args = {
    source: null, to: null, from: null,
    dryRun: false, yes: false, init: false, guided: false, help: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--source') args.source = argv[++i] || '';
    else if (a === '--to') args.to = argv[++i] || '';
    else if (a === '--from') args.from = argv[++i] || '';
    else if (a === '--dry-run' || a === '-n') args.dryRun = true;
    else if (a === '--yes' || a === '-y') args.yes = true;
    else if (a === '--init') args.init = true;
    else if (a === '--guided') args.guided = true;
    else if (a === '--help' || a === '-h') args.help = true;
  }
  return args;
}

function usage() {
  console.log(`Uso: node tools/upgrade-sdd.mjs --source <ruta-starter-nuevo> --to <version> [opciones]

Opciones:
  --source <path>   Ruta a copia fresca del starter en la versión target (obligatorio)
  --to <version>    Versión target, ej. 0.2.0
  --dry-run, -n     Previsualiza cambios sin aplicarlos
  --yes, -y         Aplica todo sin preguntar (merge candidates se sobrescriben con backup)
  --init            Modo inicialización: crea .sdd-version si no existe
  --guided          Modo guiado: cada archivo (incluso safe overlays) muestra diff y pide confirmación
  --from <version>  Versión de origen cuando se usa --init (default: 0.1.0)

Ejemplos:
  # Proyecto con .sdd-version: upgrade normal con preview
  node tools/upgrade-sdd.mjs --source ../sdd-starter-v0.2.0 --to 0.2.0 --dry-run

  # Proyecto sin .sdd-version: inicializar desde 0.1.0
  node tools/upgrade-sdd.mjs --source ../sdd-starter-v0.2.0 --to 0.2.0 --init

  # Proyecto sin versionado previo: revisión archivo por archivo
  node tools/upgrade-sdd.mjs --source ../sdd-starter-v0.2.0 --to 0.2.0 --init --guided

  # Aplicar todo sin preguntar (modo automático)
  node tools/upgrade-sdd.mjs --source ../sdd-starter-v0.2.0 --to 0.2.0 --yes
`);
}

// ── Helpers de archivos ──────────────────────────────────────────────────────

function exists(p) { return fs.existsSync(p); }

function readUtf8(p) {
  try { return fs.readFileSync(p, 'utf8'); }
  catch { return null; }
}

function backupAndWrite(filePath, content) {
  if (exists(filePath)) {
    const bak = filePath + '.bak';
    fs.copyFileSync(filePath, bak);
    console.log(`  backup → ${path.relative(PROJECT_ROOT, bak)}`);
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`  escrito → ${path.relative(PROJECT_ROOT, filePath)}`);
}

function copyFileFromSource(sourceRoot, relPath) {
  const src = path.join(sourceRoot, relPath);
  if (!exists(src)) {
    console.log(`  SKIP (no existe en source): ${relPath}`);
    return false;
  }
  const dest = path.join(PROJECT_ROOT, relPath);
  const content = readUtf8(src);
  if (content === null) {
    console.log(`  SKIP (binario o ilegible): ${relPath}`);
    return false;
  }
  backupAndWrite(dest, content);
  return true;
}

function showDiff(relPath, targetContent) {
  const localPath = path.join(PROJECT_ROOT, relPath);
  const local = exists(localPath) ? readUtf8(localPath) || '(binario)' : '(no existe)';
  const target = targetContent || '(vacío)';

  console.log(`\n--- DIFF: ${relPath} ---`);
  const localLines = local.split(/\r?\n/);
  const targetLines = target.split(/\r?\n/);
  const maxLen = Math.max(localLines.length, targetLines.length);

  for (let i = 0; i < maxLen; i++) {
    const l = localLines[i];
    const t = targetLines[i];
    if (l === t) continue;
    if (l !== undefined && t === undefined) console.log(`  - ${l}`);
    else if (l === undefined && t !== undefined) console.log(`  + ${t}`);
    else console.log(`  - ${l}\n  + ${t}`);
  }
  console.log('--- fin diff ---\n');
}

// ── Parseo del CHANGELOG ─────────────────────────────────────────────────────

function parseChangelog(changelogPath) {
  const text = readUtf8(changelogPath);
  if (!text) return null;

  const releases = [];
  const versionRe = /^## \[([\d.]+)\].*$/;
  const lines = text.split(/\r?\n/);
  let currentVersion = null;
  let currentSection = null;
  let currentFiles = {};

  for (const line of lines) {
    const vMatch = line.match(versionRe);
    if (vMatch && line.startsWith('## [')) {
      if (currentVersion) {
        releases.push({ version: currentVersion, files: { ...currentFiles } });
      }
      currentVersion = vMatch[1];
      currentSection = null;
      currentFiles = {};
      continue;
    }

    if (!currentVersion) continue;

    if (line.startsWith('### Safe overlay')) {
      currentSection = 'safe';
      continue;
    }
    if (line.startsWith('### Merge candidate')) {
      currentSection = 'merge';
      continue;
    }
    if (line.startsWith('### No touch')) {
      currentSection = 'notouch';
      continue;
    }

    if (currentSection) {
      const fileMatch = line.match(/^\| `([^`]+)` \|/);
      if (fileMatch) {
        const file = fileMatch[1];
        if (!currentFiles[file]) {
          currentFiles[file] = currentSection;
        }
      }
    }
  }

  if (currentVersion) {
    releases.push({ version: currentVersion, files: { ...currentFiles } });
  }

  return releases;
}

function getChangedFiles(changelogReleases, fromVersion, toVersion) {
  const fromIdx = changelogReleases.findIndex(r => r.version === fromVersion);
  const toIdx = changelogReleases.findIndex(r => r.version === toVersion);

  if (fromIdx === -1) {
    console.error(`ERROR: versión actual ${fromVersion} no encontrada en CHANGELOG.md`);
    return null;
  }
  if (toIdx === -1) {
    console.error(`ERROR: versión target ${toVersion} no encontrada en CHANGELOG.md`);
    return null;
  }

  const changed = { safe: [], merge: [], notouch: [] };

  // Las versiones en el CHANGELOG pueden estar en orden ascendente o descendente.
  // Iteramos desde min(fromIdx, toIdx) hasta max(fromIdx, toIdx), saltando el fromIdx.
  const start = Math.min(fromIdx, toIdx);
  const end = Math.max(fromIdx, toIdx);
  for (let i = start; i <= end; i++) {
    if (i === fromIdx) continue; // skip "from" version, only collect intermediate targets
    const release = changelogReleases[i];
    for (const [file, section] of Object.entries(release.files)) {
      if (section === 'safe') changed.safe.push(file);
      else if (section === 'merge') changed.merge.push(file);
      else if (section === 'notouch') changed.notouch.push(file);
    }
  }

  changed.safe = [...new Set(changed.safe)];
  changed.merge = [...new Set(changed.merge)];
  changed.notouch = [...new Set(changed.notouch)];

  return changed;
}

// ── Interacción ──────────────────────────────────────────────────────────────

async function askConfirm(question) {
  if (!process.stdin.isTTY) return false;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl.question(question + ' [s/N] ', ans => {
      rl.close();
      resolve(ans.trim().toLowerCase() === 's');
    });
  });
}

// ── Inicialización (.sdd-version) ────────────────────────────────────────────

function initSddVersion(targetVersion, fromVersion) {
  const sddVersionPath = path.join(PROJECT_ROOT, '.sdd-version');
  const effectiveVersion = fromVersion || '0.1.0';

  if (exists(sddVersionPath)) {
    const current = readUtf8(sddVersionPath).trim();
    console.log(`INFO: .sdd-version ya existe (${current}). Se usará sin cambios.`);
    return current;
  }

  console.log(`INFO: .sdd-version no existe. Creando con versión base ${effectiveVersion}...`);
  fs.writeFileSync(sddVersionPath, effectiveVersion + '\n', 'utf8');
  console.log(`OK:   .sdd-version → ${effectiveVersion}`);
  return effectiveVersion;
}

// ── Modo guiado (archivo por archivo, incluso safe overlays) ────────────────

async function applyGuided(sourceRoot, files, label) {
  let overwritten = 0;
  let skipped = 0;

  for (const relPath of files) {
    const srcPath = path.join(sourceRoot, relPath);
    const destPath = path.join(PROJECT_ROOT, relPath);

    if (!exists(srcPath)) {
      console.log(`  SKIP (no existe en source): ${relPath}`);
      skipped++;
      continue;
    }

    const targetContent = readUtf8(srcPath);
    if (targetContent === null) {
      console.log(`  SKIP (binario o ilegible): ${relPath}`);
      skipped++;
      continue;
    }

    if (!exists(destPath)) {
      console.log(`  NUEVO: ${relPath}`);
      copyFileFromSource(sourceRoot, relPath);
      overwritten++;
      continue;
    }

    const localContent = readUtf8(destPath);
    if (targetContent === localContent) {
      console.log(`  IDEM: ${relPath}`);
      continue;
    }

    showDiff(relPath, targetContent);
    const confirm = await askConfirm(`[${label}] ¿Sobrescribir ${relPath}?`);
    if (confirm) {
      copyFileFromSource(sourceRoot, relPath);
      overwritten++;
    } else {
      console.log(`  SKIP: ${relPath}`);
      skipped++;
    }
  }

  return { overwritten, skipped };
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const args = parseArgs(process.argv);
  if (args.help) { usage(); process.exit(0); }

  // Validación
  if (!args.source) { console.error('ERROR: --source es obligatorio'); process.exit(1); }
  if (!args.to) { console.error('ERROR: --to es obligatorio'); process.exit(1); }

  const sourceRoot = path.resolve(args.source);
  if (!exists(sourceRoot)) {
    console.error(`ERROR: --source no existe: ${sourceRoot}`);
    process.exit(1);
  }

  // ── Inicialización (.sdd-version) ──
  const sddVersionPath = path.join(PROJECT_ROOT, '.sdd-version');

  if (args.init) {
    // Modo init: crear .sdd-version si no existe
    initSddVersion(args.to, args.from);
    if (!exists(sddVersionPath)) {
      console.error('ERROR: no se pudo crear .sdd-version');
      process.exit(1);
    }
  }

  if (!exists(sddVersionPath)) {
    console.error('ERROR: no se encontró .sdd-version.');
    console.error('  Si este proyecto se instanció con bootstrap-sdd.mjs, debería existir.');
    console.error('  Si nunca tuvo versionado, usá --init para crearlo:');
    console.error('    node tools/upgrade-sdd.mjs --source <ruta> --to 0.2.0 --init');
    console.error('  Para revisión archivo por archivo:');
    console.error('    node tools/upgrade-sdd.mjs --source <ruta> --to 0.2.0 --init --guided');
    process.exit(1);
  }

  const currentVersion = readUtf8(sddVersionPath).trim();
  if (!/^\d+\.\d+\.\d+$/.test(currentVersion)) {
    console.error(`ERROR: .sdd-version contiene valor inválido: "${currentVersion}"`);
    process.exit(1);
  }

  console.log(`[SDD] Upgrade\n  Desde: ${currentVersion}\n  Hacia: ${args.to}\n  Source: ${path.relative(PROJECT_ROOT, sourceRoot)}\n`);

  // Parsear CHANGELOG del source (versión más nueva)
  const changelogSourcePath = path.join(sourceRoot, 'CHANGELOG.md');
  if (!exists(changelogSourcePath)) {
    console.error(`ERROR: no se encontró CHANGELOG.md en ${sourceRoot}`);
    process.exit(1);
  }

  const changelogReleases = parseChangelog(changelogSourcePath);
  if (!changelogReleases || !changelogReleases.length) {
    console.error('ERROR: CHANGELOG.md sin releases parseables');
    process.exit(1);
  }

  // Si mismo origen y destino: inicialización pura (crear .sdd-version, nada que cambiar)
  if (currentVersion === args.to) {
    console.log(`INFO: versión actual (${currentVersion}) ya es la target.`);
    console.log('  Si solo querías crear .sdd-version: listo.');
    console.log('  Si querías actualizar, usá --to con una versión más nueva.');
    process.exit(0);
  }

  const changed = getChangedFiles(changelogReleases, currentVersion, args.to);
  if (!changed) process.exit(1);

  const totalFiles = changed.safe.length + changed.merge.length;
  if (!totalFiles) {
    console.log(`INFO: no hay cambios entre ${currentVersion} y ${args.to}. Nada que hacer.`);
    if (!args.dryRun) {
      fs.writeFileSync(sddVersionPath, args.to + '\n', 'utf8');
      console.log(`OK: .sdd-version actualizado a ${args.to}`);
    }
    process.exit(0);
  }

  // Resumen
  console.log('── Resumen de cambios ──');
  if (changed.safe.length) {
    const modo = args.guided ? '(guiado: con confirmación)' : '(automático)';
    console.log(`\nSafe overlay (${changed.safe.length} archivos) ${modo}:`);
    changed.safe.forEach(f => console.log(`  • ${f}`));
  }
  if (changed.merge.length) {
    console.log(`\nMerge candidate (${changed.merge.length} archivos) — requieren confirmación:`);
    changed.merge.forEach(f => console.log(`  • ${f}`));
  }
  if (changed.notouch.length) {
    console.log(`\nNo touch (${changed.notouch.length} archivos) — no se modificarán:`);
    changed.notouch.forEach(f => console.log(`  • ${f}`));
  }

  if (args.dryRun) {
    console.log('\n── DRY RUN: no se aplicaron cambios ──');
    process.exit(0);
  }

  // ── Modo guiado: todo archivo por archivo ──
  if (args.guided) {
    if (changed.safe.length) {
      console.log('\n── Safe overlays (guiado: archivo por archivo) ──');
      await applyGuided(sourceRoot, changed.safe, 'safe overlay');
    }
    if (changed.merge.length) {
      console.log('\n── Merge candidates (guiado: archivo por archivo) ──');
      await applyGuided(sourceRoot, changed.merge, 'merge candidate');
    }
  } else {
    // ── Modo normal: safe overlays automáticos ──
    if (changed.safe.length) {
      console.log('\n── Aplicando safe overlays (automático) ──');
      for (const relPath of changed.safe) {
        copyFileFromSource(sourceRoot, relPath);
      }
    }

    // ── Merge candidates ──
    if (changed.merge.length) {
      console.log('\n── Merge candidates ──');
      let overwritten = 0;
      let skipped = 0;

      for (const relPath of changed.merge) {
        const destPath = path.join(PROJECT_ROOT, relPath);
        if (!exists(destPath)) {
          copyFileFromSource(sourceRoot, relPath);
          overwritten++;
          continue;
        }

        const targetContent = readUtf8(path.join(sourceRoot, relPath));
        const localContent = readUtf8(destPath);
        const unchanged = targetContent === localContent;

        if (unchanged) {
          console.log(`  IDEM: ${relPath}`);
          continue;
        }

        if (args.yes) {
          copyFileFromSource(sourceRoot, relPath);
          overwritten++;
        } else {
          showDiff(relPath, targetContent);
          const confirm = await askConfirm('¿Sobrescribir con la versión del starter?');
          if (confirm) {
            copyFileFromSource(sourceRoot, relPath);
            overwritten++;
          } else {
            console.log(`  SKIP: ${relPath} (merge manual requerido)`);
            skipped++;
          }
        }
      }

      if (skipped > 0) {
        console.log(`\nATENCIÓN: ${skipped} archivo(s) requieren merge manual.`);
      }
    }
  }

  // ── Actualizar .sdd-version ──
  fs.writeFileSync(sddVersionPath, args.to + '\n', 'utf8');
  console.log(`\nOK: .sdd-version actualizado a ${args.to}`);

  console.log('\n── Upgrade completado ──');
  console.log('Revisá los cambios con git diff antes de commitear.');
}

main().catch(err => {
  console.error('ERROR:', err.message || err);
  process.exit(1);
});
