#!/usr/bin/env node
/**
 * Writes the help centre's committed downloads (task 234; `architecture.md` §12.5.6's task-234 row (6)): the six PDFs
 * in `config/downloads/` and the two `help_download` artefacts in `config/seed/` that publish them. **The energy
 * worksheet is not this script's since task 266** (§12.5.6's task-266 row (2)): the platform writes it from the factor
 * set the store holds — `KeepWorksheetInStep`, at seed and on the worker — so a set published on A-05 reaches it with
 * no release.
 *
 *   node tools/write-help-downloads.mjs             # the dev stack's renderer, localhost:3300
 *   RENDERER_URL=http://localhost:3301 node tools/write-help-downloads.mjs
 *
 * **Generated rather than hand-made**, so each file is a function of sources this repository holds and anyone can
 * write them again:
 *
 * the two PDFs from `config/downloads/sources/<key>.<locale>.html`, written separately in each language, wrapped in the
 * document the renderer prints — tagged PDF/A-2a and PDF/UA-1, in the exported report's faces — through the renderer
 * the export prints with, so the running renderer must be up (`pnpm dev:up`).
 *
 * A PDF's bytes differ between two prints of the same source (the file's own identifiers), so running this again
 * changes every PDF's digest; commit what it writes, the artefacts with their files, or the seed refuses them.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOWNLOADS = join(ROOT, 'config/downloads');
const SOURCES = join(DOWNLOADS, 'sources');
const SEED = join(ROOT, 'config/seed');
const RENDERER_URL = process.env.RENDERER_URL ?? 'http://localhost:3300';

/** The locales the build registers, in the order `packages/i18n` declares them. */
const LOCALES = ['ro', 'en', 'ru'];

/** The api resolves the faces and PDF.js; this script borrows its dependencies rather than declaring its own. */
const apiRequire = createRequire(join(ROOT, 'apps/api/package.json'));

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

const manifest = readJson(join(SOURCES, 'downloads.json'));

// ── The PDFs ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The export's faces and subsets (`apps/api/src/infrastructure/adapters/document/document-styles.ts`), inlined. */
const FACES = [
  { from: '@fontsource/source-serif-4', weights: ['400', '600'] },
  { from: '@fontsource/ibm-plex-mono', weights: ['400'] },
];
const SUBSETS = ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'];

function faces() {
  return FACES.flatMap(({ from, weights }) =>
    weights.flatMap((weight) => {
      const css = apiRequire.resolve(`${from}/${weight}.css`);
      return [...readFileSync(css, 'utf8').matchAll(/@font-face\s*\{[^}]*\}/gu)].flatMap(([rule]) => {
        const file = /url\(\.\/files\/([^)]+\.woff2)\)/u.exec(rule)?.[1];
        if (file === undefined || !SUBSETS.some((subset) => file.endsWith(`-${subset}-${weight}-normal.woff2`))) return [];
        const data = readFileSync(join(dirname(css), 'files', file)).toString('base64');
        return [rule.replace(/src:[^;]*;/u, `src: url(data:font/woff2;base64,${data}) format('woff2');`)];
      });
    }),
  ).join('\n');
}

const escapeXml = (text) =>
  String(text).replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;').replace(/"/gu, '&quot;');

async function printPdf({ key, locale, title, styles }) {
  const body = readFileSync(join(SOURCES, `${key}.${locale}.html`), 'utf8');
  const markup = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><title>${escapeXml(title)}</title><style>${styles}</style></head><body>${body}</body></html>`;
  const response = await fetch(`${RENDERER_URL}/render`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ markup, generatedAt: Date.parse(manifest.printedAt) }),
  });
  if (!response.ok) throw new Error(`The renderer refused ${key}.${locale}: ${response.status} ${await response.text()}`);
  return Buffer.from(await response.arrayBuffer());
}

async function pageCount(pdf) {
  const { getDocument } = await import(pathToFileURL(apiRequire.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href);
  const document = await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise;
  return document.numPages;
}

// ── Writing ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const styles = `${faces()}\n${readFileSync(join(SOURCES, 'document.css'), 'utf8')}`;

for (const download of manifest.downloads) {
  const locales = {};
  for (const locale of LOCALES) {
    const title = download.titles[locale];
    const file = `${download.key}.${locale}.${download.format}`;
    const bytes = await printPdf({ key: download.key, locale, title, styles });
    writeFileSync(join(DOWNLOADS, file), bytes);
    locales[locale] = {
      title,
      format: download.format,
      pages: await pageCount(bytes),
      file,
      sha256: sha256(bytes),
      bytes: bytes.length,
    };
    console.log(`${file}: ${bytes.length} bytes, ${locales[locale].pages} p`);
  }
  writeFileSync(
    join(SEED, `help-download.${download.key}.json`),
    `${JSON.stringify({ order: download.order, locales }, null, 2)}\n`,
  );
}
