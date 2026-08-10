#!/usr/bin/env node
/**
 * validate-registry.mjs — Valida registry.json del doc-viewer enterprise.
 *
 * Uso: node tools/validate-registry.mjs [registry.json]
 *
 * Exit 0 = OK, 1 = errores de validación.
 */

import fs from 'node:fs';
import path from 'node:path';

const __dirname = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(__dirname, '..');

const VALID_TYPES = ['spec-hub', 'code-repo'];
const VALID_ROLES = ['frontend', 'backend', 'bff', 'db', 'qa', 'producto'];

function fail(msg) {
  console.error(`\x1b[31m[FAIL]\x1b[0m ${msg}`);
  process.exitCode = 1;
}

function ok(msg) {
  console.log(`\x1b[32m[OK]\x1b[0m ${msg}`);
}

function warn(msg) {
  console.error(`\x1b[33m[WARN]\x1b[0m ${msg}`);
}

function validateRegistry(registry) {
  let errors = 0;

  if (!registry || typeof registry !== 'object') {
    fail('registry.json no es un objeto JSON válido');
    return 1;
  }

  if (!registry.ecosystems || typeof registry.ecosystems !== 'object') {
    fail('Falta "ecosystems" o no es un objeto');
    return 1;
  }

  const ecosystemIds = new Set();
  const allProjectIds = new Set();
  const specHubProjects = new Set();
  const projectMap = new Map(); // projectId → { ecoId, proj }

  for (const [ecoId, eco] of Object.entries(registry.ecosystems)) {
    if (ecosystemIds.has(ecoId)) {
      fail(`Ecosistema duplicado: ${ecoId}`);
      errors++;
      continue;
    }
    ecosystemIds.add(ecoId);

    if (!eco.name || typeof eco.name !== 'string') {
      fail(`Ecosistema ${ecoId}: falta "name" o no es string`);
      errors++;
    }

    if (!eco.projects || typeof eco.projects !== 'object') {
      fail(`Ecosistema ${ecoId}: falta "projects" o no es un objeto`);
      errors++;
      continue;
    }

    for (const [projId, proj] of Object.entries(eco.projects)) {
      if (allProjectIds.has(projId)) {
        fail(`Proyecto duplicado: ${projId} (ecosistema ${ecoId})`);
        errors++;
        continue;
      }
      allProjectIds.add(projId);
      projectMap.set(projId, { ecoId, proj });

      // repo
      if (!proj.repo || typeof proj.repo !== 'string') {
        fail(`Proyecto ${projId} (${ecoId}): falta "repo" o no es string`);
        errors++;
      }

      // type
      if (!proj.type || !VALID_TYPES.includes(proj.type)) {
        fail(`Proyecto ${projId} (${ecoId}): "type" debe ser ${VALID_TYPES.join(' | ')}, recibido: "${proj.type}"`);
        errors++;
      }

      if (proj.type === 'spec-hub') {
        specHubProjects.add(projId);
      }

      // specsDir
      if (!proj.specsDir || typeof proj.specsDir !== 'string') {
        warn(`Proyecto ${projId} (${ecoId}): falta "specsDir" (default: "documentacion/producto")`);
      }

      // team
      if (proj.team && Array.isArray(proj.team)) {
        for (const role of proj.team) {
          if (!VALID_ROLES.includes(role)) {
            warn(`Proyecto ${projId} (${ecoId}): rol "${role}" no está en routes.json (${VALID_ROLES.join(', ')})`);
          }
        }
      }

      // visibility
      if (proj.visibility && !['public', 'team'].includes(proj.visibility)) {
        warn(`Proyecto ${projId} (${ecoId}): "visibility" debe ser "public" o "team", recibido: "${proj.visibility}"`);
      }
    }
  }

  // Validar referencias specHub
  for (const [projId, { ecoId, proj }] of projectMap) {
    if (proj.type === 'code-repo') {
      if (!proj.specHub) {
        warn(`Proyecto ${projId} (${ecoId}): es code-repo pero no tiene "specHub"`);
      } else if (!specHubProjects.has(proj.specHub)) {
        fail(`Proyecto ${projId} (${ecoId}): "specHub" apunta a "${proj.specHub}" que no existe o no es spec-hub`);
        errors++;
      }
    }
  }

  // Resumen
  console.log('');
  console.log(`Ecosistemas: ${ecosystemIds.size}`);
  console.log(`Proyectos: ${allProjectIds.size}`);
  console.log(`  spec-hub: ${specHubProjects.size}`);
  console.log(`  code-repo: ${allProjectIds.size - specHubProjects.size}`);

  return errors;
}

function main() {
  const inputPath = process.argv[2] || path.join(ROOT, 'registry.json');

  console.log(`[SDD] validate-registry — ${inputPath}\n`);

  if (!fs.existsSync(inputPath)) {
    fail(`No se encontró ${inputPath}`);
    process.exit(1);
  }

  let registry;
  try {
    const text = fs.readFileSync(inputPath, 'utf8');
    registry = JSON.parse(text);
  } catch (err) {
    fail(`JSON inválido: ${err.message}`);
    process.exit(1);
  }

  const errors = validateRegistry(registry);

  if (errors > 0) {
    console.error(`\n\x1b[31m${errors} error(es) de validación.\x1b[0m`);
    process.exit(1);
  } else {
    console.log('');
    ok('registry.json válido.');
    process.exit(0);
  }
}

main();
