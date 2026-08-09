#!/usr/bin/env node
/**
 * upgrade-all.mjs — Upgrade masivo de proyectos SDD desde el registry del portal.
 *
 * Uso: node tools/upgrade-all.mjs --registry <path> --to <version> [opciones]
 *
 * Lee el registry.json del portal, itera sobre cada proyecto registrado,
 * clona el repo, ejecuta upgrade-sdd.mjs, y crea un PR por proyecto.
 *
 * Requisitos:
 *   - git CLI en PATH
 *   - gh CLI en PATH (para crear PRs)
 *   - GITHUB_TOKEN con permisos de repo y PR (o gh auth login previo)
 *   - Este script se ejecuta desde el starter seed (STARTER_ROOT = ../)
 *
 * Modos:
 *   --dry-run, -n     Previsualiza sin clonar ni modificar nada.
 *   --yes, -y         Ejecuta sin confirmaciones.
 *   --projects <ids>  Solo procesa estos proyectos (separados por coma).
 *   --tmp-dir <dir>   Directorio temporal para clones (default: OS tmp).
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import os from 'node:os';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STARTER_ROOT = path.resolve(__dirname, '..');

// ── CLI ──────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const args = {
    registry: null, to: null,
    dryRun: false, yes: false,
    projects: null,
    tmpDir: path.join(os.tmpdir(), 'sdd-upgrade-all'),
    help: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--registry') args.registry = argv[++i] || '';
    else if (a === '--to') args.to = argv[++i] || '';
    else if (a === '--projects') args.projects = (argv[++i] || '').split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--tmp-dir') args.tmpDir = argv[++i] || args.tmpDir;
    else if (a === '--dry-run' || a === '-n') args.dryRun = true;
    else if (a === '--yes' || a === '-y') args.yes = true;
    else if (a === '--help' || a === '-h') args.help = true;
  }
  return args;
}

function usage() {
  console.log(`Uso: node tools/upgrade-all.mjs --registry <path> --to <version> [opciones]

  --registry <path>  Ruta al registry.json del portal (obligatorio).
  --to <version>     Version target SemVer, ej. 0.4.1 (obligatorio).
  --dry-run, -n      Previsualiza sin clonar ni modificar nada.
  --yes, -y          Ejecuta sin confirmaciones.
  --projects <ids>   Solo procesa estos proyectos (separados por coma).
  --tmp-dir <dir>    Directorio temporal para clones (default: OS tmp).
  --help, -h         Esta ayuda.

Ejemplos:
  # Preview de que proyectos se actualizarian
  node tools/upgrade-all.mjs --registry ../sdd-portal/public/registry.json --to 0.4.1 --dry-run

  # Solo dos proyectos especificos
  node tools/upgrade-all.mjs --registry ../sdd-portal/public/registry.json --to 0.4.1 --projects mi-frontend,mi-backend

  # Ejecutar todo
  node tools/upgrade-all.mjs --registry ../sdd-portal/public/registry.json --to 0.4.1 --yes
`);
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function exists(p) { return fs.existsSync(p); }
function readUtf8(p) {
  try { return fs.readFileSync(p, 'utf8'); }
  catch { return null; }
}

function dim(text) { return `\x1b[2m${text}\x1b[0m`; }
function green(text) { return `\x1b[32m${text}\x1b[0m`; }
function yellow(text) { return `\x1b[33m${text}\x1b[0m`; }
function red(text) { return `\x1b[31m${text}\x1b[0m`; }
function bold(text) { return `\x1b[1m${text}\x1b[0m`; }

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, {
    encoding: 'utf8',
    shell: true,
    stdio: 'pipe',
    timeout: opts.timeout || 60_000,
    cwd: opts.cwd,
  });
}

// ── Lectura del registry ─────────────────────────────────────────────────────

function readRegistry(registryPath) {
  if (!exists(registryPath)) {
    console.error(`${red('[FAIL]')} registry.json no encontrado: ${registryPath}`);
    return null;
  }
  try {
    return JSON.parse(readUtf8(registryPath));
  } catch (err) {
    console.error(`${red('[FAIL]')} JSON invalido: ${err.message}`);
    return null;
  }
}

function extractProjects(registry, filter) {
  const projects = [];
  for (const [ecoId, eco] of Object.entries(registry.ecosystems || {})) {
    for (const [projId, proj] of Object.entries(eco.projects || {})) {
      if (filter && !filter.includes(projId)) continue;
      projects.push({
        ecoId,
        projId,
        repo: proj.repo,
        type: proj.type,
        name: `${ecoId}/${projId}`,
      });
    }
  }
  return projects;
}

// ── Verificar prerequisitos ───────────────────────────────────────────────────

function checkPrerequisites() {
  const checks = [];
  for (const cmd of ['git', 'gh']) {
    const result = run(cmd, ['--version']);
    checks.push({ cmd, ok: result.status === 0 });
  }
  return checks;
}

// ── Clone, upgrade, PR ───────────────────────────────────────────────────────

function processProject(proj, targetVersion, tmpDir, dryRun) {
  const projectDir = path.join(tmpDir, proj.projId);
  const repoUrl = `https://${proj.repo}.git`;
  const branchName = `sdd-upgrade-v${targetVersion}`;

  console.log(`\n${bold(proj.name)} (${proj.type})`);

  if (dryRun) {
    console.log(`  ${dim('[dry-run]')} clonaria ${repoUrl}`);
    console.log(`  ${dim('[dry-run]')} upgrade → v${targetVersion}`);
    console.log(`  ${dim('[dry-run]')} PR branch: ${branchName}`);
    return { success: true, dryRun: true };
  }

  // ── Clone ──
  console.log(`  Clonando ${repoUrl}...`);
  if (exists(projectDir)) {
    fs.rmSync(projectDir, { recursive: true });
  }

  const cloneResult = run('git', ['clone', '--depth', '1', repoUrl, projectDir]);
  if (cloneResult.status !== 0) {
    console.log(`  ${red('FAIL')}: clone fallo`);
    if (cloneResult.stderr) console.log(`    ${dim(cloneResult.stderr.trim())}`);
    return { success: false, error: 'clone' };
  }
  console.log(`  ${green('clonado')}`);

  // ── Copiar upgrade-sdd.mjs al proyecto ──
  const toolSrc = path.join(STARTER_ROOT, 'tools', 'upgrade-sdd.mjs');
  const toolDest = path.join(projectDir, 'tools', 'upgrade-sdd.mjs');
  if (!exists(toolSrc)) {
    console.log(`  ${red('FAIL')}: no se encontro upgrade-sdd.mjs en el starter`);
    return { success: false, error: 'missing-upgrade-tool' };
  }
  fs.mkdirSync(path.dirname(toolDest), { recursive: true });
  fs.copyFileSync(toolSrc, toolDest);

  // ── Verificar .sdd-version actual ──
  const sddVersionPath = path.join(projectDir, '.sdd-version');
  if (!exists(sddVersionPath)) {
    console.log(`  ${yellow('SKIP')}: sin .sdd-version (proyecto sin starter SDD?)`);
    return { success: true, skipped: true, reason: 'no-sdd-version' };
  }

  const currentVersion = readUtf8(sddVersionPath).trim();
  console.log(`  .sdd-version: ${currentVersion}`);

  if (currentVersion === targetVersion) {
    console.log(`  ${dim('ya actualizado')}: v${currentVersion} (skip)`);
    return { success: true, skipped: true, reason: 'already-target' };
  }

  // ── Upgrade ──
  console.log(`  Upgrade ${currentVersion} → ${targetVersion}...`);
  const upgradeResult = run('node', [
    path.join(projectDir, 'tools', 'upgrade-sdd.mjs'),
    '--source', STARTER_ROOT,
    '--to', targetVersion,
    '--yes',
  ], { cwd: projectDir, timeout: 120_000 });

  if (upgradeResult.status !== 0) {
    console.log(`  ${red('FAIL')}: upgrade-sdd.mjs fallo`);
    if (upgradeResult.stderr) console.log(`    ${dim(upgradeResult.stderr.trim())}`);
    return { success: false, error: 'upgrade' };
  }
  console.log(`  ${green('upgrade OK')}`);

  // ── Verificar cambios ──
  const diffResult = run('git', ['diff', '--stat'], { cwd: projectDir });
  const hasChanges = diffResult.stdout && diffResult.stdout.trim().length > 0;

  if (!hasChanges) {
    console.log(`  ${dim('sin cambios')} (skip PR)`);
    return { success: true, skipped: true, reason: 'no-changes' };
  }

  console.log(`  Cambios:\n${dim(diffResult.stdout.trim())}`);

  // ── Commit + push + PR ──
  const commitResult = run('git', ['add', '-A'], { cwd: projectDir });
  if (commitResult.status !== 0) {
    console.log(`  ${red('FAIL')}: git add fallo`);
    return { success: false, error: 'git-add' };
  }

  const commitMsg = `sdd: upgrade starter ${currentVersion} → ${targetVersion}`;
  const cmResult = run('git', ['commit', '-m', commitMsg], { cwd: projectDir });
  if (cmResult.status !== 0) {
    console.log(`  ${red('FAIL')}: git commit fallo`);
    if (cmResult.stderr) console.log(`    ${dim(cmResult.stderr.trim())}`);
    return { success: false, error: 'git-commit' };
  }
  console.log(`  ${green('commit')}: ${commitMsg}`);

  // Push a branch
  const pushResult = run('git', ['push', 'origin', `HEAD:${branchName}`], { cwd: projectDir });
  if (pushResult.status !== 0) {
    console.log(`  ${yellow('WARN')}: push fallo (sin permisos?)`);
    if (pushResult.stderr) console.log(`    ${dim(pushResult.stderr.trim())}`);
    return { success: false, error: 'git-push' };
  }
  console.log(`  ${green('push')}: origin/${branchName}`);

  // Crear PR
  const prBody = [
    `## SDD Upgrade ${currentVersion} → ${targetVersion}`,
    '',
    'Upgrade automatico generado por `upgrade-all.mjs`.',
    '',
    '### Cambios aplicados',
    '',
    '```',
    diffResult.stdout.trim(),
    '```',
    '',
    '### Verificar',
    '',
    '- [ ] CI en verde',
    '- [ ] Sin regresiones en docs/producto',
    '- [ ] `.sdd-version` actualizado',
    '',
    `Orquestado desde: ${STARTER_ROOT}`,
  ].join('\n');

  const prResult = run('gh', [
    'pr', 'create',
    '--title', commitMsg,
    '--body', prBody,
    '--head', branchName,
    '--base', 'main',
  ], { cwd: projectDir });

  if (prResult.status === 0) {
    console.log(`  ${green('PR creado')}: ${prResult.stdout.trim()}`);
    return { success: true, prUrl: prResult.stdout.trim() };
  } else {
    console.log(`  ${yellow('WARN')}: gh pr create fallo`);
    if (prResult.stderr) console.log(`    ${dim(prResult.stderr.trim())}`);
    console.log(`  La rama ${branchName} ya esta pusheada. Crea el PR manualmente.`);
    return { success: true, partial: true, reason: 'pr-create-failed' };
  }
}

// ── Limpieza ──────────────────────────────────────────────────────────────────

function cleanup(tmpDir, keep) {
  if (keep) {
    console.log(`\n${dim('Directorios temporales conservados en:')} ${tmpDir}`);
  } else {
    try {
      fs.rmSync(tmpDir, { recursive: true });
      console.log(`\n${dim('Limpieza:')} ${tmpDir}`);
    } catch {
      console.log(`\n${yellow('No se pudo limpiar:')} ${tmpDir}`);
    }
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const args = parseArgs(process.argv);
  if (args.help) { usage(); process.exit(0); }

  if (!args.registry) { console.error('ERROR: --registry es obligatorio'); process.exit(1); }
  if (!args.to) { console.error('ERROR: --to es obligatorio'); process.exit(1); }
  if (!/^\d+\.\d+\.\d+$/.test(args.to)) {
    console.error(`ERROR: --to debe ser SemVer valido, recibido: ${args.to}`);
    process.exit(1);
  }

  const registryPath = path.resolve(args.registry);
  const registry = readRegistry(registryPath);
  if (!registry) process.exit(1);

  const projects = extractProjects(registry, args.projects);

  console.log(`\n${bold('SDD Upgrade All')}`);
  console.log(`  Registry: ${path.relative(process.cwd(), registryPath)}`);
  console.log(`  Target: v${args.to}`);
  console.log(`  Starter seed: ${path.relative(process.cwd(), STARTER_ROOT)}`);
  console.log(`  Proyectos en registry: ${projects.length}`);

  if (!projects.length) {
    console.log(`\n${yellow('Sin proyectos para procesar.')}`);
    if (args.projects) console.log(`  Filtro: ${args.projects.join(', ')}`);
    process.exit(0);
  }

  // Prerequisitos
  if (!args.dryRun) {
    console.log(`\n${bold('Prerequisitos:')}`);
    const checks = checkPrerequisites();
    let allOk = true;
    for (const c of checks) {
      const status = c.ok ? green('OK') : red('FALTA');
      console.log(`  ${c.cmd}: ${status}`);
      if (!c.ok) allOk = false;
    }
    if (!allOk) {
      console.log(`\n${red('Faltan prerequisitos. Instalalos y volve a intentar.')}`);
      process.exit(1);
    }
  }

  // Resumen
  console.log(`\n${bold('── Proyectos ──')}`);
  for (const p of projects) {
    console.log(`  ${p.name} ${dim(`(${p.type})`)} → ${p.repo}`);
  }

  if (args.dryRun) {
    console.log(`\n${bold('── DRY RUN ──')}`);
    for (const p of projects) {
      processProject(p, args.to, args.tmpDir, true);
    }
    console.log(`\n${dim('Dry run completo. Ejecuta sin --dry-run para aplicar.')}`);
    process.exit(0);
  }

  // Confirmacion
  if (!args.yes) {
    if (!process.stdin.isTTY) {
      console.log(`\n${yellow('Sin TTY interactiva. Usa --yes para ejecutar sin confirmacion.')}`);
      process.exit(0);
    }

    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await new Promise(resolve => {
      rl.question(`\nActualizar ${projects.length} proyecto(s) a v${args.to}? [s/N] `, ans => {
        rl.close();
        resolve(ans.trim().toLowerCase() === 's');
      });
    });
    if (!answer) {
      console.log('Cancelado.');
      process.exit(0);
    }
  }

  // Preparar directorio temporal
  fs.mkdirSync(args.tmpDir, { recursive: true });

  // ── Ejecutar ──
  console.log(`\n${bold('── Ejecutando ──')}`);
  const results = [];
  for (const proj of projects) {
    const result = processProject(proj, args.to, args.tmpDir, false);
    results.push({ ...proj, ...result });
  }

  // ── Resumen ──
  console.log(`\n${bold('── Resultado ──')}`);

  const succeeded = results.filter(r => r.success && !r.skipped).length;
  const skipped = results.filter(r => r.skipped).length;
  const failed = results.filter(r => !r.success).length;

  for (const r of results) {
    const icon = r.skipped ? dim('—') : r.success ? green('✓') : red('✗');
    const detail = r.skipped
      ? dim(`(${r.reason || 'skipped'})`)
      : r.prUrl
        ? green(r.prUrl)
        : r.error
          ? red(r.error)
          : '';
    console.log(`  ${icon} ${r.name} ${detail}`);
  }

  console.log(`\n  ${green(`Actualizados: ${succeeded}`)}  ${dim(`Skipped: ${skipped}`)}  ${failed ? red(`Fallidos: ${failed}`) : ''}`);

  // Limpieza
  cleanup(args.tmpDir, failed > 0);

  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('ERROR:', err.message || err);
  process.exit(1);
});
