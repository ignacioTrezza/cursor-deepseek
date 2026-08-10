#!/usr/bin/env node
// Bootstrap de instanciación SDD Starter.
// Uso: node tools/bootstrap-sdd.mjs [--svc backend] [--svc bff] [--skip-npm]
// Acciones: clonar comunicacion-<svc>/, npm install MCP/ingesta,
// validar routes.json vs a_/de_, verificar skills y rules, checklist.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STARTER_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const svcs = [];
  let skipNpm = false;
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--svc') svcs.push(String(argv[++i] || '').trim());
    else if (a === '--skip-npm') skipNpm = true;
    else if (a === '--help' || a === '-h') return { help: true, svcs, skipNpm };
  }
  return { help: false, svcs: svcs.filter(Boolean), skipNpm };
}

function usage() {
  console.log(`Uso: node tools/bootstrap-sdd.mjs [--svc <nombre>]... [--skip-npm]`);
  console.log(`Ej.: node tools/bootstrap-sdd.mjs --svc backend --svc portal`);
}

function exists(p) {
  return fs.existsSync(p);
}

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirRecursive(from, to);
    else fs.copyFileSync(from, to);
  }
}

function cloneComunicacion(svc) {
  const plantilla = path.join(
    STARTER_ROOT,
    'documentacion/desarrollo/comunicacion/_plantilla'
  );
  const dest = path.join(
    STARTER_ROOT,
    `documentacion/desarrollo/comunicacion-${svc}`
  );
  if (!exists(plantilla)) {
    console.error(`FAIL: no existe plantilla ${plantilla}`);
    return false;
  }
  if (exists(dest)) {
    console.log(`OK:   comunicacion-${svc}/ ya existe (skip)`);
    return true;
  }
  copyDirRecursive(plantilla, dest);
  console.log(`OK:   clonado comunicacion-${svc}/`);
  return true;
}

function npmInstall(dir) {
  if (!exists(path.join(dir, 'package.json'))) {
    console.log(`SKIP: npm install — sin package.json en ${path.relative(STARTER_ROOT, dir)}`);
    return true;
  }
  console.log(`…    npm install en ${path.relative(STARTER_ROOT, dir)}`);
  const r = spawnSync('npm', ['install'], {
    cwd: dir,
    encoding: 'utf8',
    shell: true,
    stdio: 'inherit',
  });
  if (r.status !== 0) {
    console.error(`FAIL: npm install en ${dir}`);
    return false;
  }
  console.log(`OK:   npm install ${path.relative(STARTER_ROOT, dir)}`);
  return true;
}

function validateRoutes() {
  const routesPath = path.join(
    STARTER_ROOT,
    'documentacion/desarrollo/backlog/routes.json'
  );
  if (!exists(routesPath)) {
    console.error('FAIL: falta documentacion/desarrollo/backlog/routes.json');
    return false;
  }
  const routes = JSON.parse(fs.readFileSync(routesPath, 'utf8'));
  const backlogRoot = path.join(STARTER_ROOT, 'documentacion/desarrollo/backlog');
  let ok = true;
  for (const [role, paths] of Object.entries(routes.roles || {})) {
    for (const key of ['a', 'de']) {
      const rel = paths[key];
      if (!rel) {
        console.error(`FAIL: routes.json rol ${role} sin clave ${key}`);
        ok = false;
        continue;
      }
      const abs = path.join(backlogRoot, rel);
      if (!exists(abs)) {
        console.error(`FAIL: falta archivo de backlog ${rel} (rol ${role})`);
        ok = false;
      } else {
        console.log(`OK:   backlog ${role}/${key} → ${rel}`);
      }
    }
  }
  return ok;
}

function verifySkillsAndRules() {
  const skillsRoot = path.join(STARTER_ROOT, '.cursor/skills');
  let ok = true;
  if (!exists(skillsRoot)) {
    console.error('FAIL: falta .cursor/skills/');
    return false;
  }
  const dirs = fs
    .readdirSync(skillsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  if (!dirs.length) {
    console.error('FAIL: .cursor/skills/ sin skills');
    ok = false;
  }
  for (const name of dirs) {
    const skillMd = path.join(skillsRoot, name, 'SKILL.md');
    if (!exists(skillMd)) {
      console.error(`FAIL: falta SKILL.md en .cursor/skills/${name}/`);
      ok = false;
    } else {
      console.log(`OK:   skill ${name}`);
    }
  }
  const expectedRules = [
    'sdd-proceso-dod.mdc',
    'sdd-documentacion-maestra.mdc',
    'sdd-codigo-tras-doc.mdc',
    'sdd-no-mock-sin-int.mdc',
    'sdd-backlog-inbox.mdc',
    'sdd-bootstrap-cantera.mdc',
  ];
  const rulesDir = path.join(STARTER_ROOT, '.cursor/rules');
  for (const r of expectedRules) {
    if (!exists(path.join(rulesDir, r))) {
      console.error(`FAIL: falta rule ${r}`);
      ok = false;
    } else {
      console.log(`OK:   rule ${r}`);
    }
  }
  return ok;
}

function printChecklist() {
  console.log(`
── Checklist post-bootstrap ──
[ ] Cursor → Settings → MCP → sdd-specs en verde (ver .cursor/mcp.json)
[ ] Cursor → Settings → Hooks → postToolUse → route-inbox.js
[ ] Node.js en PATH (hook H-01 + MCP + ingesta)
[ ] Completar producto/ (glosario → PRD → SRS) o destilar desde insumos/
[ ] Ajustar roles en documentacion/desarrollo/backlog/routes.json si hace falta
[ ] Por cada contraparte: ya clonada con --svc, o correr de nuevo el bootstrap
`);
}

function main() {
  const args = parseArgs(process.argv);
  if (args.help) {
    usage();
    process.exit(0);
  }

  console.log(`Starter root: ${STARTER_ROOT}\n`);
  let failed = 0;

  const svcs = args.svcs.length ? args.svcs : [];
  if (!svcs.length) {
    console.log('INFO: sin --svc; no se clona comunicación (solo validaciones + npm)');
  }
  for (const svc of svcs) {
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(svc)) {
      console.error(`FAIL: nombre de servicio inválido: ${svc}`);
      failed += 1;
      continue;
    }
    if (!cloneComunicacion(svc)) failed += 1;
  }

  if (!args.skipNpm) {
    if (!npmInstall(path.join(STARTER_ROOT, 'tools/mcp-specs'))) failed += 1;
    if (!npmInstall(path.join(STARTER_ROOT, 'tools/ingesta'))) failed += 1;
  } else {
    console.log('SKIP: npm install (--skip-npm)');
  }

  if (!validateRoutes()) failed += 1;
  if (!verifySkillsAndRules()) failed += 1;

  // Crear .sdd-version con la versión actual del starter
  const versionPath = path.join(STARTER_ROOT, '.sdd-version');
  const versionContent = fs.existsSync(versionPath) ? fs.readFileSync(versionPath, 'utf8').trim() : '0.1.0';
  fs.writeFileSync(versionPath, versionContent + '\n', 'utf8');
  console.log(`OK:   .sdd-version → ${versionContent}`);

  printChecklist();

  if (failed > 0) {
    console.error(`\nBootstrap FAILED (${failed} error(es))`);
    process.exit(1);
  }
  console.log('\nBootstrap PASSED');
  process.exit(0);
}

main();
