#!/usr/bin/env node
'use strict';

/**
 * route-inbox.js — Hook postToolUse (SDD Starter)
 *
 * Lee la bandeja `_inbox.md` tras Write/StrReplace.
 * Enruta filas con @para:<rol> / @de:<rol> según `backlog/routes.json`
 * (roles dinámicos; no hardcodear frontend/backend/producto).
 *
 * Si no existe routes.json, intenta descubrir roles por carpetas hijas
 * con archivos a_<rol>.md / de_<rol>.md.
 */

const fs = require('fs');
const path = require('path');

let rawInput = '';
try {
  rawInput = fs.readFileSync(0, 'utf8');
} catch (_) {
  exit('');
}

let hookInput = {};
try {
  hookInput = JSON.parse(rawInput);
} catch (_) {
  exit('');
}

const toolInput = hookInput.tool_input || {};
const filePath = (toolInput.path || '').replace(/\\/g, '/');

if (!filePath.endsWith('_inbox.md')) {
  exit('');
}

const inboxPath = path.resolve(filePath);
const backlogDir = path.dirname(inboxPath);

if (!fs.existsSync(inboxPath)) {
  exit('');
}

const ROUTES = buildRoutes(backlogDir);
if (Object.keys(ROUTES).length === 0) {
  exit('');
}

const content = fs.readFileSync(inboxPath, 'utf8');
const lines = content.split(/\r?\n/);
const remaining = [];
const moved = [];

for (const line of lines) {
  const trimmed = line.trim();
  const isTableRow = trimmed.startsWith('|');
  const isSeparatorRow = /^\|[\s|:-]+\|$/.test(trimmed);
  const isHeaderRow =
    trimmed.includes('Tag destino') || trimmed.includes('Tag en la fila');

  if (!isTableRow || isSeparatorRow || isHeaderRow) {
    remaining.push(line);
    continue;
  }

  let routed = false;
  for (const [tag, destPath] of Object.entries(ROUTES)) {
    if (line.includes(tag)) {
      const cleaned = line
        .replace(tag, '')
        .replace(/\|\s*\|/, '|')
        .trim();

      try {
        fs.appendFileSync(destPath, '\n' + cleaned + '\n', 'utf8');
        moved.push({ tag, dest: path.relative(backlogDir, destPath) });
      } catch (_) {
        remaining.push(line);
      }

      routed = true;
      break;
    }
  }

  if (!routed) {
    remaining.push(line);
  }
}

if (moved.length > 0) {
  fs.writeFileSync(inboxPath, remaining.join('\n'), 'utf8');
  const summary = moved.map((m) => `  • ${m.tag}  →  ${m.dest}`).join('\n');
  exit(
    `[inbox-router] ${moved.length} nota(s) enrutada(s):\n${summary}\n` +
      `Revisá los archivos de destino para ajustar el formato si hace falta.`
  );
}

exit('');

function buildRoutes(backlogDir) {
  const routes = {};
  const configPath = path.join(backlogDir, 'routes.json');

  if (fs.existsSync(configPath)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      const roles = cfg.roles || {};
      for (const [role, files] of Object.entries(roles)) {
        if (files.a) {
          routes[`@para:${role}`] = path.join(backlogDir, files.a);
        }
        if (files.de) {
          routes[`@de:${role}`] = path.join(backlogDir, files.de);
        }
      }
      return routes;
    } catch (_) {
      // caer a descubrimiento por carpetas
    }
  }

  // Fallback: carpetas hijas con a_<name>.md / de_<name>.md
  let entries = [];
  try {
    entries = fs.readdirSync(backlogDir, { withFileTypes: true });
  } catch (_) {
    return routes;
  }

  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const role = ent.name;
    const aPath = path.join(backlogDir, role, `a_${role}.md`);
    const dePath = path.join(backlogDir, role, `de_${role}.md`);
    if (fs.existsSync(aPath)) routes[`@para:${role}`] = aPath;
    if (fs.existsSync(dePath)) routes[`@de:${role}`] = dePath;
  }

  return routes;
}

function exit(message) {
  const out = message
    ? JSON.stringify({ additional_context: message })
    : JSON.stringify({ additional_context: '' });
  process.stdout.write(out);
  process.exit(0);
}
