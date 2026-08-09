#!/usr/bin/env node
/**
 * orchestrate-multi.mjs — Orquestador de bootstrap multi-proyecto SDD.
 *
 * Uso: node tools/orchestrate-multi.mjs <manifiesto> [opciones]
 *
 * Lee un manifiesto sdd-multi.json y orquesta el bootstrap de N proyectos:
 *   - Valida el manifiesto (IDs, tipos, referencias specHub, comunicaciones).
 *   - Genera script bash con `gh repo create` por proyecto.
 *   - Por cada proyecto copia el starter seed y ejecuta bootstrap-sdd.mjs.
 *   - Crea directorios comunicacion-<label>/ bidireccionales entre pares.
 *   - Genera entradas de registry.json para insertar en el portal.
 *   - Opcionalmente: crea PR en el repo del portal con el registry actualizado.
 *
 * Modos:
 *   --dry-run          Previsualiza sin modificar nada.
 *   --yes              Ejecuta sin confirmaciones.
 *   --generate-scripts Solo genera scripts (gh repo create + entries registry), sin tocar disco.
 *   --execute          Ejecuta bootstrap localmente (requiere directorios accesibles).
 *   --portal-dir <dir> Directorio local del portal para autoRegister.
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STARTER_ROOT = path.resolve(__dirname, '..');

// ── Tipos validos ────────────────────────────────────────────────────────────

const VALID_TYPES = ['spec-hub', 'code-repo'];
const VALID_ROLES = ['frontend', 'backend', 'bff', 'db', 'qa', 'producto'];

// ── CLI ──────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const args = {
    manifest: null,
    dryRun: false,
    yes: false,
    generateScripts: false,
    execute: false,
    portalDir: null,
    help: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run' || a === '-n') args.dryRun = true;
    else if (a === '--yes' || a === '-y') args.yes = true;
    else if (a === '--generate-scripts') args.generateScripts = true;
    else if (a === '--execute') args.execute = true;
    else if (a === '--portal-dir') args.portalDir = argv[++i] || '';
    else if (a === '--help' || a === '-h') args.help = true;
    else if (!a.startsWith('--')) args.manifest = a;
  }
  return args;
}

function usage() {
  console.log(`Uso: node tools/orchestrate-multi.mjs <manifiesto> [opciones]

  <manifiesto>       Ruta a sdd-multi.json (plantilla: sdd-multi.template.json)

Opciones:
  --dry-run, -n      Previsualiza todo sin modificar nada.
  --yes, -y          Ejecuta sin pedir confirmacion.
  --generate-scripts Solo genera scripts (gh repo create + entries registry).
  --execute          Ejecuta bootstrap localmente (requiere directorios de proyecto accesibles).
  --portal-dir <dir> Directorio local del SDD Portal (para autoRegister).
  --help, -h         Esta ayuda.

Ejemplos:
  # Solo generar scripts
  node tools/orchestrate-multi.mjs sdd-multi.json --generate-scripts

  # Preview de todo
  node tools/orchestrate-multi.mjs sdd-multi.json --dry-run

  # Ejecutar con portal local
  node tools/orchestrate-multi.mjs sdd-multi.json --execute --yes --portal-dir ../sdd-portal
`);
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function exists(p) { return fs.existsSync(p); }
function readUtf8(p) {
  try { return fs.readFileSync(p, 'utf8'); }
  catch { return null; }
}
function mkdir(p) { fs.mkdirSync(p, { recursive: true }); }

function copyDirRecursive(src, dest) {
  mkdir(dest);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirRecursive(from, to);
    else fs.copyFileSync(from, to);
  }
}

function dim(text) {
  return `\x1b[2m${text}\x1b[0m`;
}

function green(text) {
  return `\x1b[32m${text}\x1b[0m`;
}

function yellow(text) {
  return `\x1b[33m${text}\x1b[0m`;
}

function red(text) {
  return `\x1b[31m${text}\x1b[0m`;
}

function bold(text) {
  return `\x1b[1m${text}\x1b[0m`;
}

// ── Validacion del manifiesto ────────────────────────────────────────────────

function validateManifest(m) {
  const errors = [];
  const warnings = [];

  // Top-level
  if (!m || typeof m !== 'object') { errors.push('El manifiesto no es un objeto JSON valido'); return { errors, warnings }; }

  if (!m.ecosystem || typeof m.ecosystem !== 'object') {
    errors.push('Falta "ecosystem" o no es un objeto');
    return { errors, warnings };
  }
  if (!m.ecosystem.id || !/^[a-z0-9][a-z0-9_-]*$/i.test(m.ecosystem.id)) {
    errors.push('ecosystem.id invalido (debe ser [a-z0-9][a-z0-9_-]*)');
  }
  if (!m.ecosystem.name || typeof m.ecosystem.name !== 'string') {
    errors.push('ecosystem.name es obligatorio');
  }

  if (!Array.isArray(m.projects) || m.projects.length === 0) {
    errors.push('"projects" debe ser un array no vacio');
    return { errors, warnings };
  }

  // Proyectos
  const projectIds = new Set();
  const specHubIds = new Set();
  const projectMap = new Map();

  for (const proj of m.projects) {
    if (!proj.id || !/^[a-z0-9][a-z0-9_-]*$/i.test(proj.id)) {
      errors.push(`Proyecto con id invalido: "${proj.id}" (debe ser [a-z0-9][a-z0-9_-]*)`);
      continue;
    }
    if (projectIds.has(proj.id)) {
      errors.push(`Proyecto duplicado: ${proj.id}`);
      continue;
    }
    projectIds.add(proj.id);
    projectMap.set(proj.id, proj);

    if (!proj.repo || typeof proj.repo !== 'string') {
      errors.push(`Proyecto ${proj.id}: falta "repo"`);
    }
    if (!proj.type || !VALID_TYPES.includes(proj.type)) {
      errors.push(`Proyecto ${proj.id}: "type" debe ser ${VALID_TYPES.join(' | ')}, recibido "${proj.type}"`);
    }

    if (proj.type === 'spec-hub') {
      specHubIds.add(proj.id);
      if (!proj.ci || !proj.ci.enforcements) {
        warnings.push(`Proyecto ${proj.id} (spec-hub): sin "ci.enforcements" definido`);
      }
    }

    if (proj.type === 'code-repo') {
      if (!proj.specHub) {
        errors.push(`Proyecto ${proj.id} es code-repo pero no tiene "specHub"`);
      } else {
        // Se valida despues de recolectar todos los spec-hubs
      }
    }

    if (proj.team && Array.isArray(proj.team)) {
      for (const role of proj.team) {
        if (!VALID_ROLES.includes(role)) {
          warnings.push(`Proyecto ${proj.id}: rol "${role}" no esta en la lista conocida (${VALID_ROLES.join(', ')})`);
        }
      }
    }

    if (!proj.specsDir) {
      warnings.push(`Proyecto ${proj.id}: falta "specsDir" (default: "documentacion/producto")`);
    }
  }

  // Validar specHub referencias (despues de recolectar todos)
  for (const [id, proj] of projectMap) {
    if (proj.type === 'code-repo' && proj.specHub && !specHubIds.has(proj.specHub)) {
      errors.push(`Proyecto ${id}: "specHub" apunta a "${proj.specHub}" que no existe o no es spec-hub`);
    }
  }

  // Comunicaciones
  if (m.communications && Array.isArray(m.communications)) {
    const seenPairs = new Set();
    for (const comm of m.communications) {
      if (!comm.from || !projectIds.has(comm.from)) {
        errors.push(`Comunicacion: "from" "${comm.from}" no es un proyecto valido`);
      }
      if (!comm.to || !projectIds.has(comm.to)) {
        errors.push(`Comunicacion: "to" "${comm.to}" no es un proyecto valido`);
      }
      if (!comm.label || !/^[a-z0-9][a-z0-9_-]*$/i.test(comm.label)) {
        errors.push(`Comunicacion: "label" "${comm.label}" invalido (debe ser [a-z0-9][a-z0-9_-]*)`);
      }
      if (comm.from === comm.to) {
        errors.push(`Comunicacion: "from" y "to" son el mismo proyecto (${comm.from})`);
      }
      const pairKey = `${comm.from}::${comm.to}`;
      if (seenPairs.has(pairKey)) {
        warnings.push(`Comunicacion duplicada: ${comm.from} ↔ ${comm.to}`);
      }
      seenPairs.add(pairKey);
    }
  }

  // Portal
  if (m.portal && typeof m.portal === 'object') {
    if (m.portal.autoRegister === true && !m.portal.registryRepo) {
      warnings.push('portal.autoRegister es true pero falta registryRepo');
    }
  }

  return { errors, warnings, projectIds: [...projectIds], specHubIds: [...specHubIds] };
}

// ── Generacion de script gh repo create ─────────────────────────────────────

function generateGhScript(manifest, outputDir) {
  const lines = ['#!/usr/bin/env bash', '# Script generado por orchestrate-multi.mjs', '# Crea los repos en GitHub. Revisar y ejecutar manualmente.', ''];
  lines.push(`# Ecosistema: ${manifest.ecosystem.id} — ${manifest.ecosystem.name}`);
  lines.push('');

  for (const proj of manifest.projects) {
    const [owner, name] = proj.repo.replace('github.com/', '').split('/');
    const typeFlag = proj.visibility === 'public' ? '--public' : '--private';
    lines.push(`# ${proj.id} (${proj.type})`);
    lines.push(`gh repo create ${owner}/${name} ${typeFlag} --description "SDD ${proj.type}: ${proj.id}" --clone`);
    lines.push('');
  }

  lines.push('echo "Repos creados. Ahora ejecuta orchestrate-multi.mjs con --execute para bootstrapear."');
  lines.push('');

  const scriptPath = path.join(outputDir || process.cwd(), 'create-repos.sh');
  fs.writeFileSync(scriptPath, lines.join('\n'), 'utf8');
  try { fs.chmodSync(scriptPath, 0o755); } catch {}
  return scriptPath;
}

// ── Bootstrap individual ─────────────────────────────────────────────────────

function bootstrapProject(proj, svcs, projectDir) {
  if (!exists(projectDir)) {
    console.log(`  ${red('SKIP')}: directorio no existe — ${projectDir}`);
    console.log(`    Clona el repo primero: git clone https://${proj.repo}.git ${projectDir}`);
    return false;
  }

  console.log(`  Copiando starter seed a ${path.basename(projectDir)}...`);

  // Copiar todo el starter seed excepto .git y tools/orchestrate-multi.mjs
  const skipFiles = new Set(['.git', 'node_modules', 'sdd-multi.template.json']);
  for (const entry of fs.readdirSync(STARTER_ROOT, { withFileTypes: true })) {
    if (skipFiles.has(entry.name)) continue;
    const src = path.join(STARTER_ROOT, entry.name);
    const dest = path.join(projectDir, entry.name);
    if (entry.isDirectory()) {
      if (exists(dest)) {
        console.log(`    ${dim('existe')}: ${entry.name}/ (skip)`);
      } else {
        copyDirRecursive(src, dest);
        console.log(`    ${green('copiado')}: ${entry.name}/`);
      }
    } else {
      if (exists(dest)) {
        console.log(`    ${dim('existe')}: ${entry.name} (skip)`);
      } else {
        fs.copyFileSync(src, dest);
        console.log(`    ${green('copiado')}: ${entry.name}`);
      }
    }
  }

  // Ejecutar bootstrap-sdd.mjs dentro del proyecto
  const bootstrapPath = path.join(projectDir, 'tools', 'bootstrap-sdd.mjs');
  if (exists(bootstrapPath)) {
    const svcArgs = svcs.map(s => `--svc ${s}`);
    console.log(`  Ejecutando bootstrap-sdd.mjs ${svcArgs.join(' ')}...`);
    const result = spawnSync('node', [bootstrapPath, ...svcArgs.flatMap(s => ['--svc', s]), '--skip-npm'], {
      cwd: projectDir,
      encoding: 'utf8',
      shell: true,
      stdio: 'pipe',
    });
    if (result.status === 0) {
      console.log(`  ${green('OK')}: bootstrap completado`);
    } else {
      console.log(`  ${yellow('WARN')}: bootstrap termino con codigo ${result.status}`);
      if (result.stderr) console.log(`    ${dim(result.stderr.trim())}`);
      return false;
    }
  } else {
    console.log(`  ${yellow('WARN')}: no se encontro tools/bootstrap-sdd.mjs en el proyecto`);
    return false;
  }

  return true;
}

// ── Crear comunicaciones ─────────────────────────────────────────────────────

function createCommunications(manifest, projectDirs) {
  const plantilla = path.join(STARTER_ROOT, 'documentacion', 'desarrollo', 'comunicacion', '_plantilla');
  if (!exists(plantilla)) {
    console.log(`  ${red('FAIL')}: no existe plantilla de comunicacion en ${plantilla}`);
    return;
  }

  if (!manifest.communications || !manifest.communications.length) {
    console.log(`  ${dim('(sin comunicaciones definidas)')}`);
    return;
  }

  // Indexar proyectos por id
  const projectMap = new Map();
  for (const proj of manifest.projects) {
    projectMap.set(proj.id, proj);
  }

  for (const comm of manifest.communications) {
    const fromDir = projectDirs[comm.from];
    const toDir = projectDirs[comm.to];

    if (!fromDir || !toDir) {
      console.log(`  ${yellow('SKIP')}: ${comm.from} ↔ ${comm.to} — directorio no encontrado`);
      continue;
    }

    // from → comunicacion-<label>/
    const fromCommDir = path.join(fromDir, 'documentacion', 'desarrollo', `comunicacion-${comm.label}`);
    if (!exists(fromCommDir)) {
      copyDirRecursive(plantilla, fromCommDir);
      console.log(`  ${green('creado')}: ${comm.from}/comunicacion-${comm.label}/`);
    } else {
      console.log(`  ${dim('existe')}: ${comm.from}/comunicacion-${comm.label}/ (skip)`);
    }

    // to → comunicacion-<fromId>/
    const toLabel = comm.from;
    const toCommDir = path.join(toDir, 'documentacion', 'desarrollo', `comunicacion-${toLabel}`);
    if (!exists(toCommDir)) {
      copyDirRecursive(plantilla, toCommDir);
      console.log(`  ${green('creado')}: ${comm.to}/comunicacion-${toLabel}/`);
    } else {
      console.log(`  ${dim('existe')}: ${comm.to}/comunicacion-${toLabel}/ (skip)`);
    }
  }
}

// ── Generar entries de registry ──────────────────────────────────────────────

function generateRegistryEntries(manifest) {
  const eco = manifest.ecosystem;
  const projects = {};

  for (const proj of manifest.projects) {
    const entry = {
      repo: proj.repo,
      type: proj.type,
      specsDir: proj.specsDir || 'documentacion/producto',
      team: proj.team || [],
      visibility: proj.visibility || 'team',
    };

    if (proj.type === 'spec-hub') {
      entry.rules = {
        enforcements: proj.ci?.enforcements || ['L4'],
        automations: proj.ci?.automations || ['A-PR-DoD'],
      };
      entry.tools = {
        docViewer: '/docs',
        flowMaker: '/docs/flows',
      };
    }

    if (proj.type === 'code-repo') {
      if (proj.specHub) entry.specHub = proj.specHub;
      if (proj.tools) entry.tools = proj.tools;
    }

    projects[proj.id] = entry;
  }

  return {
    ecosystems: {
      [eco.id]: {
        name: eco.name,
        projects,
      },
    },
  };
}

// ── Auto-registro en el portal ───────────────────────────────────────────────

function autoRegisterInPortal(manifest, registryEntries, portalDir, dryRun) {
  const registryPath = path.join(portalDir, 'public', 'registry.json');
  if (!exists(registryPath)) {
    console.log(`  ${red('FAIL')}: no se encontro registry.json en ${registryPath}`);
    return false;
  }

  const current = JSON.parse(readUtf8(registryPath));
  const ecoId = manifest.ecosystem.id;

  if (!current.ecosystems) current.ecosystems = {};

  if (current.ecosystems[ecoId]) {
    // Merge: agregar proyectos nuevos, mantener existentes
    const existing = current.ecosystems[ecoId].projects || {};
    const incoming = registryEntries.ecosystems[ecoId].projects;
    for (const [projId, projEntry] of Object.entries(incoming)) {
      if (!existing[projId]) {
        existing[projId] = projEntry;
        console.log(`    ${green('+')} ${ecoId}/${projId}`);
      } else {
        console.log(`    ${dim('existe')}: ${ecoId}/${projId} (skip)`);
      }
    }
    current.ecosystems[ecoId].projects = existing;
    // Actualizar nombre del ecosistema si cambio
    current.ecosystems[ecoId].name = manifest.ecosystem.name;
  } else {
    // Ecosistema nuevo
    current.ecosystems[ecoId] = registryEntries.ecosystems[ecoId];
    console.log(`    ${green('+')} ecosistema: ${ecoId}`);
  }

  if (dryRun) {
    console.log(`\n  ${dim('[dry-run]')} registry.json actualizado (no escrito):`);
    console.log(JSON.stringify(current, null, 2));
    return true;
  }

  // Backup
  const bakPath = registryPath + '.bak';
  fs.copyFileSync(registryPath, bakPath);
  console.log(`    ${dim('backup')}: ${path.relative(portalDir, bakPath)}`);

  fs.writeFileSync(registryPath, JSON.stringify(current, null, 2) + '\n', 'utf8');
  console.log(`    ${green('escrito')}: ${path.relative(portalDir, registryPath)}`);

  // Intentar crear PR
  try {
    const result = spawnSync('gh', [
      'pr', 'create',
      '--title', `registry: agrega ecosistema ${ecoId}`,
      '--body', `Orquestacion multi-proyecto: registra los proyectos del ecosistema ${manifest.ecosystem.name} (${ecoId}).\n\nProyectos: ${Object.keys(registryEntries.ecosystems[ecoId].projects).join(', ')}`,
      '--base', 'main',
    ], { cwd: portalDir, encoding: 'utf8', shell: true, stdio: 'pipe' });

    if (result.status === 0) {
      console.log(`    ${green('PR creado')}: ${result.stdout.trim()}`);
    } else {
      console.log(`    ${yellow('WARN')}: no se pudo crear PR automaticamente`);
      console.log(`    ${dim('Crea el PR manualmente o hace commit + push')}`);
    }
  } catch {
    console.log(`    ${yellow('WARN')}: gh CLI no disponible. Crea el PR manualmente.`);
  }

  return true;
}

// ── Verificar CI/CD workflows ────────────────────────────────────────────────

function verifyCiWorkflows(manifest, projectDirs) {
  console.log(`\n${bold('CI/CD')}:`);
  for (const proj of manifest.projects) {
    const dir = projectDirs[proj.id];
    if (!dir || !exists(dir)) continue;

    const workflowsDir = path.join(dir, '.github', 'workflows');
    if (!exists(workflowsDir)) {
      console.log(`  ${yellow('WARN')}: ${proj.id} — sin .github/workflows/`);
      continue;
    }

    if (proj.type === 'spec-hub') {
      const deployDocs = path.join(workflowsDir, 'deploy-docs.yml');
      if (exists(deployDocs)) {
        console.log(`  ${green('OK')}: ${proj.id} — deploy-docs.yml`);
      } else {
        console.log(`  ${yellow('WARN')}: ${proj.id} — falta deploy-docs.yml`);
      }
    }

    if (proj.type === 'code-repo') {
      const sddDod = path.join(workflowsDir, 'sdd-dod.yml');
      if (exists(sddDod)) {
        console.log(`  ${green('OK')}: ${proj.id} — sdd-dod.yml`);
      } else {
        console.log(`  ${yellow('WARN')}: ${proj.id} — falta sdd-dod.yml`);
      }
    }
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const args = parseArgs(process.argv);
  if (args.help) { usage(); process.exit(0); }

  if (!args.manifest) {
    console.error('ERROR: falta el manifiesto.');
    console.error('Uso: node tools/orchestrate-multi.mjs <manifiesto.json>');
    console.error('Plantilla disponible: sdd-multi.template.json');
    process.exit(1);
  }

  const manifestPath = path.resolve(args.manifest);
  if (!exists(manifestPath)) {
    console.error(`ERROR: manifiesto no encontrado: ${manifestPath}`);
    process.exit(1);
  }

  let manifest;
  try {
    manifest = JSON.parse(readUtf8(manifestPath));
  } catch (err) {
    console.error(`ERROR: JSON invalido en ${manifestPath}: ${err.message}`);
    process.exit(1);
  }

  // ── Validar ──
  const { errors, warnings } = validateManifest(manifest);

  if (warnings.length) {
    for (const w of warnings) console.log(`${yellow('[WARN]')} ${w}`);
  }

  if (errors.length) {
    console.log('');
    for (const e of errors) console.log(`${red('[FAIL]')} ${e}`);
    console.log(`\n${red(`${errors.length} error(es) de validacion.`)}`);
    console.log('Corregi el manifiesto y volve a intentar.');
    process.exit(1);
  }

  console.log(`\n${bold('SDD Orchestrate Multi')}`);
  console.log(`  Manifiesto: ${path.relative(process.cwd(), manifestPath)}`);
  console.log(`  Ecosistema: ${manifest.ecosystem.id} — ${manifest.ecosystem.name}`);
  console.log(`  Proyectos: ${manifest.projects.length}`);
  console.log(`  Comunicaciones: ${manifest.communications?.length || 0}`);

  // ── Resumen ──
  console.log(`\n${bold('── Proyectos ──')}`);
  for (const proj of manifest.projects) {
    const tipo = proj.type === 'spec-hub' ? green('spec-hub') : dim('code-repo');
    console.log(`  ${proj.id} ${tipo} → ${proj.repo}`);
  }

  if (manifest.communications?.length) {
    console.log(`\n${bold('── Comunicaciones ──')}`);
    for (const comm of manifest.communications) {
      console.log(`  ${comm.from} ↔ ${comm.to}  (label: ${comm.label})`);
    }
  }

  // ── Generar scripts (siempre, incluso en dry-run) ──
  const scriptPath = generateGhScript(manifest, process.cwd());
  console.log(`\n${green('Script generado')}: ${scriptPath}`);

  if (args.dryRun || args.generateScripts) {
    // Generar entries de registry
    const registryEntries = generateRegistryEntries(manifest);
    console.log(`\n${bold('── Registry entries (preview) ──')}`);
    console.log(JSON.stringify(registryEntries, null, 2));

    if (args.portalDir && manifest.portal?.autoRegister) {
      console.log(`\n${bold('── Auto-registro en portal ──')}`);
      autoRegisterInPortal(manifest, registryEntries, args.portalDir, true);
    }

    if (args.dryRun) {
      console.log(`\n${bold('── DRY RUN completo ──')}`);
      console.log('Ejecuta sin --dry-run para aplicar los cambios.');
    } else {
      console.log(`\n${bold('── Scripts generados ──')}`);
      console.log('Revisa los scripts y ejecuta --execute para bootstrapear.');
    }
    process.exit(0);
  }

  // ── Modo execute ──
  if (!args.execute) {
    console.log(`\n${yellow('Usa --execute para bootstrapear los proyectos localmente.')}`);
    console.log(`O --dry-run para ver que se haria sin tocar nada.`);
    process.exit(0);
  }

  // Mapear svcs por proyecto desde comunicaciones
  const projectSvcs = new Map();
  for (const proj of manifest.projects) {
    projectSvcs.set(proj.id, []);
  }
  if (manifest.communications) {
    for (const comm of manifest.communications) {
      const fromSvcs = projectSvcs.get(comm.from) || [];
      if (!fromSvcs.includes(comm.label)) fromSvcs.push(comm.label);
      projectSvcs.set(comm.from, fromSvcs);
    }
  }

  // Resolver directorios de proyecto (asumimos que estan en el mismo nivel que el starter)
  const projectDirs = {};
  const parentDir = path.resolve(STARTER_ROOT, '..');
  for (const proj of manifest.projects) {
    const repoName = proj.repo.split('/').pop();
    projectDirs[proj.id] = path.join(parentDir, repoName);
  }

  // Confirmacion
  if (!args.yes) {
    console.log(`\n${bold('Directorios de proyecto:')}`);
    for (const [id, dir] of Object.entries(projectDirs)) {
      const status = exists(dir) ? green('existe') : yellow('no existe');
      console.log(`  ${id}: ${dir} (${status})`);
    }

    if (!process.stdin.isTTY) {
      console.log(`\n${yellow('Sin TTY interactiva. Usa --yes para ejecutar sin confirmacion.')}`);
      process.exit(0);
    }

    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await new Promise(resolve => {
      rl.question('\n¿Bootstrapear estos proyectos? [s/N] ', ans => {
        rl.close();
        resolve(ans.trim().toLowerCase() === 's');
      });
    });
    if (!answer) {
      console.log('Cancelado.');
      process.exit(0);
    }
  }

  // ── Ejecutar bootstrap por proyecto ──
  console.log(`\n${bold('── Bootstrap ──')}`);
  let failed = 0;
  for (const proj of manifest.projects) {
    const dir = projectDirs[proj.id];
    const svcs = projectSvcs.get(proj.id) || [];
    console.log(`\n${bold(proj.id)} (${proj.type}) ${svcs.length ? `svcs: ${svcs.join(', ')}` : 'sin svcs'}`);
    if (!bootstrapProject(proj, svcs, dir)) {
      failed++;
    }
  }

  // ── Crear comunicaciones ──
  if (manifest.communications?.length) {
    console.log(`\n${bold('── Comunicaciones ──')}`);
    createCommunications(manifest, projectDirs);
  }

  // ── Verificar CI/CD ──
  verifyCiWorkflows(manifest, projectDirs);

  // ── Registry ──
  const registryEntries = generateRegistryEntries(manifest);
  console.log(`\n${bold('── Registry ──')}`);
  console.log('Entradas generadas para registry.json del portal:');
  console.log(JSON.stringify(registryEntries, null, 2));

  if (args.portalDir && manifest.portal?.autoRegister) {
    console.log(`\n${bold('── Auto-registro ──')}`);
    autoRegisterInPortal(manifest, registryEntries, args.portalDir, false);
  } else if (manifest.portal?.autoRegister) {
    console.log(`\n${yellow('Para auto-registrar en el portal, usa --portal-dir <dir>')}`);
  }

  // ── Resultado ──
  console.log(`\n${bold('── Resultado ──')}`);
  if (failed > 0) {
    console.log(`${red(`${failed} proyecto(s) fallaron.`)} Revisa los errores arriba.`);
    process.exit(1);
  }
  console.log(green('Orquestacion completada.'));
  console.log(`\nProximos pasos:`);
  console.log(`  1. Revisa cada proyecto con git diff`);
  console.log(`  2. Completa documentacion/producto/ en cada spec-hub`);
  console.log(`  3. Configura secrets de CI (SDD_PORTAL_TOKEN, etc.)`);
  console.log(`  4. Pushea los cambios y verifica CI en verde`);
  process.exit(0);
}

main().catch(err => {
  console.error('ERROR:', err.message || err);
  process.exit(1);
});
