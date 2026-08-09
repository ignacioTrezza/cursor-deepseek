#!/usr/bin/env node
/**
 * upgrade-portal.mjs — Actualiza una instancia del SDD Portal a una version mas nueva del seed.
 *
 * Uso: node tools/upgrade-portal.mjs --source <path> --to <version> [opciones]
 *
 *   --source       Ruta a copia fresca del portal seed en la version target (obligatorio).
 *   --to           Version target SemVer, ej. 0.3.0 (obligatorio).
 *   --dry-run      Previsualiza sin aplicar cambios.
 *   --yes          Aplica safe overlays y merge candidates sin preguntar.
 *                  Los merge candidates se sobrescriben (con backup .bak).
 *   --init         Modo inicializacion: crea .portal-version si no existe.
 *   --guided       Modo guiado archivo por archivo: incluso safe overlays
 *                  muestran diff y piden confirmacion individual.
 *   --from <ver>   Version de origen para --init (default: 0.2.0).
 *
 * Clasificacion de cambios (segun CHANGELOG.md del portal seed):
 *   Safe overlay   → se sobrescribe automaticamente con backup .bak
 *   Merge candidate → muestra diff y pide confirmacion interactiva.
 *   No touch        → nunca se toca (env, specs, build output, ADRs existentes).
 *
 * Manejo especial de package.json:
 *   No se sobrescribe. Se hace merge inteligente: se agregan dependencias
 *   que existen en el seed pero no en la instancia. No se quitan dependencias
 *   que la instancia haya agregado por su cuenta.
 *
 * Manejo especial de ADRs:
 *   Los archivos docs/adr/ADR-* que existen en el source pero NO en la
 *   instancia se copian como nuevos (son adiciones, no sobrescrituras).
 */

import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';

const __dirname = path.dirname(new URL(import.meta.url).pathname);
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
  console.log(`Uso: node tools/upgrade-portal.mjs --source <ruta-portal-seed> --to <version> [opciones]

Opciones:
  --source <path>   Ruta a copia fresca del portal seed en la version target (obligatorio)
  --to <version>    Version target, ej. 0.3.0
  --dry-run, -n     Previsualiza cambios sin aplicarlos
  --yes, -y         Aplica todo sin preguntar (merge candidates se sobrescriben con backup)
  --init            Modo inicializacion: crea .portal-version si no existe
  --guided          Modo guiado: cada archivo (incluso safe overlays) muestra diff y pide confirmacion
  --from <version>  Version de origen cuando se usa --init (default: 0.2.0)

Ejemplos:
  # Portal con .portal-version: upgrade normal con preview
  node tools/upgrade-portal.mjs --source ../sdd-portal-seed-v0.3.0 --to 0.3.0 --dry-run

  # Portal sin .portal-version: inicializar desde 0.2.0
  node tools/upgrade-portal.mjs --source ../sdd-portal-seed-v0.3.0 --to 0.3.0 --init

  # Aplicar todo sin preguntar (modo automatico)
  node tools/upgrade-portal.mjs --source ../sdd-portal-seed-v0.3.0 --to 0.3.0 --yes
`);
}

// ── Helpers de archivos ──────────────────────────────────────────────────────

function exists(p) { return fs.existsSync(p); }

function readUtf8(p) {
  try { return fs.readFileSync(p, 'utf8'); }
  catch { return null; }
}

function writeUtf8(p, content) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
}

function backupAndWrite(filePath, content) {
  if (exists(filePath)) {
    const bak = filePath + '.bak';
    fs.copyFileSync(filePath, bak);
    console.log(`  backup → ${path.relative(PROJECT_ROOT, bak)}`);
  }
  writeUtf8(filePath, content);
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
  const target = targetContent || '(vacio)';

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
  let currentExtras = {};

  for (const line of lines) {
    const vMatch = line.match(versionRe);
    if (vMatch && line.startsWith('## [')) {
      if (currentVersion) {
        releases.push({ version: currentVersion, files: { ...currentFiles }, extras: { ...currentExtras } });
      }
      currentVersion = vMatch[1];
      currentSection = null;
      currentFiles = {};
      currentExtras = {};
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

    // Capture extra deps info for package.json handling
    if (currentSection === 'safe' && line.includes('marked') && line.includes('renderizado')) {
      if (!currentExtras.newDeps) currentExtras.newDeps = [];
      currentExtras.newDeps.push('marked');
    }
    if (currentSection === 'safe' && line.includes('highlight.js') && line.includes('syntax')) {
      if (!currentExtras.newDeps) currentExtras.newDeps = [];
      currentExtras.newDeps.push('highlight.js');
    }
    if (currentSection === 'safe' && line.includes('sortablejs') && line.includes('drag')) {
      if (!currentExtras.newDeps) currentExtras.newDeps = [];
      currentExtras.newDeps.push('sortablejs');
    }
  }

  if (currentVersion) {
    releases.push({ version: currentVersion, files: { ...currentFiles }, extras: { ...currentExtras } });
  }

  return releases;
}

function getChangedFiles(changelogReleases, fromVersion, toVersion) {
  const fromIdx = changelogReleases.findIndex(r => r.version === fromVersion);
  const toIdx = changelogReleases.findIndex(r => r.version === toVersion);

  if (fromIdx === -1) {
    console.error(`ERROR: version actual ${fromVersion} no encontrada en CHANGELOG.md del seed`);
    return null;
  }
  if (toIdx === -1) {
    console.error(`ERROR: version target ${toVersion} no encontrada en CHANGELOG.md del seed`);
    return null;
  }

  const changed = { safe: [], merge: [], notouch: [] };
  for (let i = fromIdx + 1; i <= toIdx; i++) {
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

// ── Merge de package.json ────────────────────────────────────────────────────

function mergePackageJson(sourceRoot) {
  const srcPkgPath = path.join(sourceRoot, 'package.json');
  const destPkgPath = path.join(PROJECT_ROOT, 'package.json');

  if (!exists(srcPkgPath) || !exists(destPkgPath)) {
    console.log('  SKIP package.json merge (no existe en source o destino)');
    return false;
  }

  const srcPkg = JSON.parse(readUtf8(srcPkgPath));
  const destPkg = JSON.parse(readUtf8(destPkgPath));
  let changed = false;

  // Merge dependencies (union — add deps from seed that are missing, don't remove custom ones)
  for (const depType of ['dependencies', 'devDependencies']) {
    if (srcPkg[depType]) {
      if (!destPkg[depType]) {
        destPkg[depType] = {};
        changed = true;
      }
      for (const [name, version] of Object.entries(srcPkg[depType])) {
        if (!destPkg[depType][name]) {
          destPkg[depType][name] = version;
          console.log(`  + deps: ${name}@${version} (${depType})`);
          changed = true;
        }
      }
    }
  }

  // Merge scripts (union)
  if (!destPkg.scripts) destPkg.scripts = {};
  for (const [name, cmd] of Object.entries(srcPkg.scripts || {})) {
    if (!destPkg.scripts[name]) {
      destPkg.scripts[name] = cmd;
      changed = true;
    }
  }

  if (changed) {
    backupAndWrite(destPkgPath, JSON.stringify(destPkg, null, 2) + '\n');
    console.log('\n  ATENCION: package.json modificado. Ejecuta npm install para sincronizar dependencias.\n');
  } else {
    console.log('  IDEM: package.json');
  }

  return changed;
}

// ── Nuevos ADRs ──────────────────────────────────────────────────────────────

function copyNewAdrs(sourceRoot) {
  const srcAdrDir = path.join(sourceRoot, 'docs', 'adr');
  const destAdrDir = path.join(PROJECT_ROOT, 'docs', 'adr');

  if (!exists(srcAdrDir)) return;

  if (!exists(destAdrDir)) {
    fs.mkdirSync(destAdrDir, { recursive: true });
  }

  const srcFiles = fs.readdirSync(srcAdrDir).filter(f => f.startsWith('ADR-') && f.endsWith('.md'));
  let copied = 0;

  for (const file of srcFiles) {
    const destPath = path.join(destAdrDir, file);
    if (!exists(destPath)) {
      const content = readUtf8(path.join(srcAdrDir, file));
      if (content) {
        writeUtf8(destPath, content);
        console.log(`  NUEVO ADR: docs/adr/${file}`);
        copied++;
      }
    }
  }

  if (copied > 0) {
    console.log(`  ${copied} ADR(s) nuevo(s) copiado(s).`);
  }
}

// ── Interaccion ──────────────────────────────────────────────────────────────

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

// ── Inicializacion (.portal-version) ─────────────────────────────────────────

function initPortalVersion(targetVersion, fromVersion) {
  const portalVersionPath = path.join(PROJECT_ROOT, '.portal-version');
  const effectiveVersion = fromVersion || '0.2.0';

  if (exists(portalVersionPath)) {
    const current = readUtf8(portalVersionPath).trim();
    console.log(`INFO: .portal-version ya existe (${current}). Se usara sin cambios.`);
    return current;
  }

  console.log(`INFO: .portal-version no existe. Creando con version base ${effectiveVersion}...`);
  fs.writeFileSync(portalVersionPath, effectiveVersion + '\n', 'utf8');
  console.log(`OK:   .portal-version → ${effectiveVersion}`);
  return effectiveVersion;
}

// ── Modo guiado (archivo por archivo) ────────────────────────────────────────

async function applyGuided(sourceRoot, files, label) {
  let overwritten = 0;
  let skipped = 0;

  for (const relPath of files) {
    // Skip special files handled separately
    if (relPath === 'package.json' || relPath.startsWith('docs/adr/')) continue;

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

  // Validacion
  if (!args.source) { console.error('ERROR: --source es obligatorio'); process.exit(1); }
  if (!args.to) { console.error('ERROR: --to es obligatorio'); process.exit(1); }

  const sourceRoot = path.resolve(args.source);
  if (!exists(sourceRoot)) {
    console.error(`ERROR: --source no existe: ${sourceRoot}`);
    process.exit(1);
  }

  // ── Inicializacion (.portal-version) ──
  const portalVersionPath = path.join(PROJECT_ROOT, '.portal-version');

  if (args.init) {
    initPortalVersion(args.to, args.from);
    if (!exists(portalVersionPath)) {
      console.error('ERROR: no se pudo crear .portal-version');
      process.exit(1);
    }
  }

  if (!exists(portalVersionPath)) {
    console.error('ERROR: no se encontro .portal-version.');
    console.error('  Si este portal se instancio desde el seed, deberia existir.');
    console.error('  Si nunca tuvo versionado, usa --init para crearlo:');
    console.error('    node tools/upgrade-portal.mjs --source <ruta> --to 0.2.0 --init');
    process.exit(1);
  }

  const currentVersion = readUtf8(portalVersionPath).trim();
  if (!/^\d+\.\d+\.\d+$/.test(currentVersion)) {
    console.error(`ERROR: .portal-version contiene valor invalido: "${currentVersion}"`);
    process.exit(1);
  }

  console.log(`[SDD Portal] Upgrade\n  Desde: ${currentVersion}\n  Hacia: ${args.to}\n  Source: ${path.relative(PROJECT_ROOT, sourceRoot)}\n`);

  // Parsear CHANGELOG del source (version mas nueva)
  const changelogSourcePath = path.join(sourceRoot, 'CHANGELOG.md');
  if (!exists(changelogSourcePath)) {
    console.error(`ERROR: no se encontro CHANGELOG.md en ${sourceRoot}`);
    process.exit(1);
  }

  const changelogReleases = parseChangelog(changelogSourcePath);
  if (!changelogReleases || !changelogReleases.length) {
    console.error('ERROR: CHANGELOG.md sin releases parseables');
    process.exit(1);
  }

  // Si mismo origen y destino: inicializacion pura
  if (currentVersion === args.to) {
    console.log(`INFO: version actual (${currentVersion}) ya es la target.`);
    console.log('  Si solo querias crear .portal-version: listo.');
    console.log('  Si querias actualizar, usa --to con una version mas nueva.');
    process.exit(0);
  }

  const changed = getChangedFiles(changelogReleases, currentVersion, args.to);
  if (!changed) process.exit(1);

  const totalFiles = changed.safe.length + changed.merge.length;
  if (!totalFiles && currentVersion !== args.to) {
    console.log(`INFO: no hay cambios de archivos entre ${currentVersion} y ${args.to}.`);
    console.log('  Se actualizara .portal-version.');
  }

  // Resumen
  console.log('── Resumen de cambios ──');
  if (changed.safe.length) {
    const modo = args.guided ? '(guiado: con confirmacion)' : '(automatico)';
    console.log(`\nSafe overlay (${changed.safe.length} archivos) ${modo}:`);
    changed.safe.forEach(f => console.log(`  * ${f}`));
  }
  if (changed.merge.length) {
    console.log(`\nMerge candidate (${changed.merge.length} archivos) — requieren confirmacion:`);
    changed.merge.forEach(f => console.log(`  * ${f}`));
  }
  if (changed.notouch.length) {
    console.log(`\nNo touch (${changed.notouch.length} archivos) — no se modificaran:`);
    changed.notouch.forEach(f => console.log(`  * ${f}`));
  }

  if (args.dryRun) {
    console.log('\n── DRY RUN: no se aplicaron cambios ──');
    process.exit(0);
  }

  // ── Modo guiado: todo archivo por archivo ──
  if (args.guided) {
    if (changed.safe.length) {
      console.log('\n── Safe overlays (guiado: archivo por archivo) ──');
      await applyGuided(sourceRoot, changed.safe.filter(f => f !== 'package.json'), 'safe overlay');
    }
    if (changed.merge.length) {
      console.log('\n── Merge candidates (guiado: archivo por archivo) ──');
      await applyGuided(sourceRoot, changed.merge.filter(f => f !== 'package.json'), 'merge candidate');
    }
    // Special handling
    mergePackageJson(sourceRoot);
    copyNewAdrs(sourceRoot);
  } else {
    // ── Modo normal: safe overlays automaticos ──
    if (changed.safe.length) {
      console.log('\n── Aplicando safe overlays (automatico) ──');
      for (const relPath of changed.safe) {
        if (relPath === 'package.json') continue;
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
          const confirm = await askConfirm('¿Sobrescribir con la version del seed?');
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
        console.log(`\nATENCION: ${skipped} archivo(s) requieren merge manual.`);
      }
    }

    // ── Merge especial de package.json ──
    mergePackageJson(sourceRoot);

    // ── Nuevos ADRs ──
    copyNewAdrs(sourceRoot);
  }

  // ── Actualizar .portal-version ──
  fs.writeFileSync(portalVersionPath, args.to + '\n', 'utf8');
  console.log(`\nOK: .portal-version actualizado a ${args.to}`);

  console.log('\n── Upgrade completado ──');
  console.log('Revisa los cambios con git diff antes de commitear.');
  console.log('Si package.json cambio, ejecuta npm install.');
}

main().catch(err => {
  console.error('ERROR:', err.message || err);
  process.exit(1);
});
