#!/usr/bin/env node
/**
 * CLI ingesta SDD: fuentes → documentacion/insumos/ + INDICE-FUENTES.md (FTE-*).
 *
 * Uso:
 *   node tools/ingesta/src/index.js --from <carpeta> [--docs documentacion] [--dry-run]
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import mammoth from 'mammoth';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STARTER_ROOT = path.resolve(__dirname, '../../..');

const TEXT_EXTS = new Set(['.md', '.txt']);
const DOCX_EXTS = new Set(['.docx']);
const PANDOC_EXTS = new Set(['.pptx', '.pdf']);

function parseArgs(argv) {
  const out = { from: null, docs: 'documentacion', dryRun: false };
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--from') out.from = argv[++i];
    else if (a === '--docs') out.docs = argv[++i];
    else if (a === '--dry-run') out.dryRun = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

function usage() {
  console.log(`Uso: node tools/ingesta/src/index.js --from <carpeta> [--docs documentacion] [--dry-run]`);
}

function slugify(name) {
  return String(name || 'fuente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'fuente';
}

function hashFile(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function resolveDocsRoot(docsArg) {
  if (path.isAbsolute(docsArg)) return docsArg;
  const fromCwd = path.resolve(process.cwd(), docsArg);
  if (fs.existsSync(fromCwd)) return fromCwd;
  const fromStarter = path.resolve(STARTER_ROOT, docsArg);
  if (fs.existsSync(fromStarter)) return fromStarter;
  return fromCwd;
}

function ensureDir(dir, dryRun) {
  if (dryRun) return;
  fs.mkdirSync(dir, { recursive: true });
}

function listSourceFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    if (!e.isFile()) continue;
    const ext = path.extname(e.name).toLowerCase();
    if (TEXT_EXTS.has(ext) || DOCX_EXTS.has(ext) || PANDOC_EXTS.has(ext)) {
      files.push(path.join(dir, e.name));
    }
  }
  return files.sort();
}

function readIndex(indexPath) {
  if (!fs.existsSync(indexPath)) {
    return {
      text: `# Índice de fuentes (FTE-*)\n\n> Cada fila es un insumo versionado. Generado/actualizado por \`tools/ingesta\`.\n\n| ID | Título / slug | Origen | Fecha ingesta | Hash | Tipo | Estado | Archivo |\n|----|---------------|--------|---------------|------|------|--------|---------|\n`,
      nextNum: 1,
      hashes: new Set(),
    };
  }
  const text = fs.readFileSync(indexPath, 'utf8');
  let max = 0;
  const hashes = new Set();
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/\|\s*FTE-(\d{3})\s*\|/);
    if (m) max = Math.max(max, Number(m[1]));
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length >= 6 && /^[a-f0-9]{12}$/i.test(cells[5] || '')) {
      hashes.add(cells[5].toLowerCase());
    }
  }
  return { text, nextNum: max + 1, hashes };
}

function appendIndexRow(indexText, row) {
  const line = `| ${row.id} | ${row.title} | ${row.origin} | ${row.date} | ${row.hash} | ${row.type} | ${row.status} | ${row.file} |`;
  const trimmed = indexText.replace(/\s*$/, '');
  return `${trimmed}\n${line}\n`;
}

function pandocAvailable() {
  const r = spawnSync('pandoc', ['--version'], { encoding: 'utf8', shell: true });
  return r.status === 0;
}

async function convertToMarkdown(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const base = path.basename(filePath);

  if (TEXT_EXTS.has(ext)) {
    const body = fs.readFileSync(filePath, 'utf8');
    if (ext === '.md') return { md: body, type: 'md', status: 'ingerido' };
    return {
      md: `# ${base}\n\n${body}`,
      type: 'txt',
      status: 'ingerido',
    };
  }

  if (DOCX_EXTS.has(ext)) {
    const result = await mammoth.convertToMarkdown({ path: filePath });
    return {
      md: `# ${base}\n\n${result.value}\n`,
      type: 'docx',
      status: 'ingerido',
      warnings: result.messages,
    };
  }

  if (PANDOC_EXTS.has(ext)) {
    if (!pandocAvailable()) {
      return {
        md: null,
        type: ext.slice(1),
        status: 'pendiente-conversion',
        note: 'pandoc no está en PATH; convertir manualmente o instalar pandoc',
      };
    }
    const r = spawnSync(
      'pandoc',
      [filePath, '-t', 'markdown', '--wrap=none'],
      { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, shell: true }
    );
    if (r.status !== 0) {
      return {
        md: null,
        type: ext.slice(1),
        status: 'pendiente-conversion',
        note: (r.stderr || 'pandoc falló').trim().slice(0, 200),
      };
    }
    return {
      md: `# ${base}\n\n${r.stdout}`,
      type: ext.slice(1),
      status: 'ingerido',
    };
  }

  return { md: null, type: 'unknown', status: 'omitido', note: 'extensión no soportada' };
}

function wrapIngested(md, meta) {
  const header = [
    `<!-- FTE: ${meta.id} | origen: ${meta.origin} | hash: ${meta.hash} | fecha: ${meta.date} -->`,
    '',
    `> **Fuente:** \`${meta.id}\` — ingerido desde \`${meta.origin}\`.`,
    '',
  ].join('\n');
  return `${header}${md.trim()}\n`;
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.help || !args.from) {
    usage();
    process.exit(args.help ? 0 : 1);
  }

  const fromDir = path.resolve(args.from);
  if (!fs.existsSync(fromDir) || !fs.statSync(fromDir).isDirectory()) {
    console.error(`FAIL: --from no es una carpeta: ${fromDir}`);
    process.exit(1);
  }

  const docsRoot = resolveDocsRoot(args.docs);
  const insumosDir = path.join(docsRoot, 'insumos');
  const indexPath = path.join(insumosDir, 'INDICE-FUENTES.md');

  ensureDir(insumosDir, args.dryRun);

  const files = listSourceFiles(fromDir);
  if (!files.length) {
    console.error(`FAIL: no hay archivos .md/.txt/.docx/.pptx/.pdf en ${fromDir}`);
    process.exit(1);
  }

  let index = readIndex(indexPath);
  let nextNum = index.nextNum;
  let written = 0;
  let skipped = 0;

  for (const filePath of files) {
    const hash = hashFile(filePath);
    if (index.hashes.has(hash)) {
      console.log(`SKIP (hash ya ingerido): ${path.basename(filePath)}`);
      skipped += 1;
      continue;
    }

    const slug = slugify(path.basename(filePath));
    const id = `FTE-${String(nextNum).padStart(3, '0')}`;
    const outName = `fte-${String(nextNum).padStart(3, '0')}-${slug}.md`;
    const outPath = path.join(insumosDir, outName);
    const date = todayIso();
    const origin = path.relative(process.cwd(), filePath).replace(/\\/g, '/') || path.basename(filePath);

    const converted = await convertToMarkdown(filePath);
    const row = {
      id,
      title: slug,
      origin,
      date,
      hash,
      type: converted.type,
      status: converted.status,
      file: converted.md ? outName : '—',
    };

    console.log(
      `${args.dryRun ? 'DRY ' : ''}${id} ← ${path.basename(filePath)} [${converted.type}] ${converted.status}`
    );
    if (converted.note) console.log(`      nota: ${converted.note}`);

    if (!args.dryRun) {
      if (converted.md) {
        fs.writeFileSync(outPath, wrapIngested(converted.md, row), 'utf8');
      }
      index.text = appendIndexRow(index.text, row);
      index.hashes.add(hash);
    }

    nextNum += 1;
    written += 1;
  }

  if (!args.dryRun && written > 0) {
    fs.writeFileSync(indexPath, index.text, 'utf8');
  }

  console.log(`\nListo: ${written} procesados, ${skipped} omitidos (hash). Índice: ${indexPath}`);
}

main().catch((err) => {
  console.error(`FAIL: ${err.message || err}`);
  process.exit(1);
});
