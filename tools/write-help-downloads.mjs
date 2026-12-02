#!/usr/bin/env node
/**
 * Writes the help centre's downloads (task 234; `architecture.md` §12.5.6's task-234 row (6)): the nine files in
 * `config/downloads/` and the three `help_download` artefacts in `config/seed/` that publish them.
 *
 *   node tools/write-help-downloads.mjs             # the dev stack's renderer, localhost:3300
 *   RENDERER_URL=http://localhost:3301 node tools/write-help-downloads.mjs
 *
 * **Generated rather than hand-made**, so each file is a function of sources this repository holds and anyone can
 * write them again:
 *
 * - the two PDFs from `config/downloads/sources/<key>.<locale>.html`, written separately in each language, wrapped in
 *   the document the renderer prints — tagged PDF/A-2a and PDF/UA-1, in the exported report's faces — through the
 *   renderer the export prints with, so the running renderer must be up (`pnpm dev:up`);
 * - the worksheet from the **latest window** of `config/seed/emission-factor-set.md.json`, named in the calculator's
 *   own words (`apps/web/src/messages/<locale>.json`), its other words from `sources/downloads.json`. **So it is
 *   written again whenever a factor set is published** — `help-downloads.spec.ts` in `apps/api` fails until it is.
 *
 * A PDF's bytes differ between two prints of the same source (the file's own identifiers), so running this again
 * changes every PDF's digest; commit what it writes, the artefacts with their files, or the seed refuses them.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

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

// ── The worksheet ───────────────────────────────────────────────────────────────────────────────────────────────────

/** A zip archive of the given parts, deflated, with no timestamp, so the same parts write the same bytes. */
function zip(parts) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, text] of parts) {
    const data = Buffer.from(text, 'utf8');
    const packed = deflateRawSync(data, { level: 9 });
    const path = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // the name is UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x0021, 12); // 1 January 1980, the format's zero
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(path.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x0021, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(path.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, path, packed);
    centrals.push(central, path);
    offset += local.length + path.length + packed.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(parts.length, 8);
  end.writeUInt16LE(parts.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

const column = (index) => {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
};

/** The cell styles `styles.xml` declares, by what each is for. */
const STYLE = { PLAIN: 0, TITLE: 1, HEADING: 2, INPUT: 3, FIGURE: 4, FACTOR: 5, GUIDE: 6, TOTAL_LABEL: 7, TOTAL: 8 };

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.000"/><numFmt numFmtId="165" formatCode="0.0000000"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="14"/><name val="Calibri"/><family val="2"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF4F0"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FF3A434C"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="9">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="bottom"/></xf>
<xf numFmtId="4" fontId="0" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const text = (ref, value, style = STYLE.PLAIN) =>
  `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
const number = (ref, value, style) => `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
const blank = (ref, style) => `<c r="${ref}" s="${style}"/>`;
/** A formula with its value cached as zero — every quantity is empty until the reader enters one. */
const formula = (ref, expression, style) => `<c r="${ref}" s="${style}"><f>${escapeXml(expression)}</f><v>0</v></c>`;
const row = (index, cells, height) =>
  `<row r="${index}"${height === undefined ? '' : ` ht="${height}" customHeight="1"`}>${cells.join('')}</row>`;

function sheet({ columns, rows, merges = [], frozen }) {
  const cols = columns.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`);
  const pane =
    frozen === undefined
      ? '<sheetView workbookViewId="0"/>'
      : `<sheetView workbookViewId="0"><pane xSplit="${frozen.x}" ySplit="${frozen.y}" topLeftCell="${column(frozen.x)}${frozen.y + 1}" activePane="bottomRight" state="frozen"/></sheetView>`;
  const merged = merges.length === 0 ? '' : `<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews>${pane}</sheetViews><cols>${cols.join('')}</cols><sheetData>${rows.join('')}</sheetData>${merged}</worksheet>`;
}

/** The factor set the seed holds latest: its schedule's last window. */
function latestFactorSet() {
  const { schedule } = readJson(join(SEED, 'emission-factor-set.md.json'));
  return schedule[schedule.length - 1].payload;
}

function worksheet({ locale, title }) {
  const words = manifest.worksheet[locale];
  const calculator = readJson(join(ROOT, `apps/web/src/messages/${locale}.json`)).organization.calculator;
  const set = latestFactorSet();
  const lines = set.sources.flatMap((source) =>
    Object.entries(source.units).map(([unit, perUnit]) => ({ source, unit, perUnit })),
  );

  const FIRST = 6; // the figures' first row, under the title, the guide, the set and the headings
  const MONTHS = 2; // column C
  const TOTAL = MONTHS + 12;
  const ENERGY = TOTAL + 1;
  const EMISSIONS = TOTAL + 2;
  const factors = `'${words.factorsSheet}'`;

  const figureRows = lines.map((line, index) => {
    const at = FIRST + index;
    const factorRow = 2 + index;
    return row(at, [
      text(`A${at}`, calculator.sources[line.source.key]),
      text(`B${at}`, calculator.units[line.unit]),
      ...Array.from({ length: 12 }, (_, month) => blank(`${column(MONTHS + month)}${at}`, STYLE.INPUT)),
      formula(`${column(TOTAL)}${at}`, `SUM(${column(MONTHS)}${at}:${column(MONTHS + 11)}${at})`, STYLE.FIGURE),
      formula(`${column(ENERGY)}${at}`, `${column(TOTAL)}${at}*${factors}!C${factorRow}`, STYLE.FIGURE),
      formula(`${column(EMISSIONS)}${at}`, `${column(ENERGY)}${at}*${factors}!D${factorRow}`, STYLE.FIGURE),
    ]);
  });

  const last = FIRST + lines.length - 1;
  const totalsAt = last + 2;
  const scopes = Object.keys(calculator.scopes);
  const totals = [
    ...scopes.map((scope, index) => {
      const cells = lines.flatMap((line, at) => (line.source.ghgScope === scope ? [`${column(EMISSIONS)}${FIRST + at}`] : []));
      const at = totalsAt + index;
      return row(at, [
        text(`A${at}`, `${calculator.scopes[scope]} — ${words.emissions}`, STYLE.TOTAL_LABEL),
        formula(`${column(EMISSIONS)}${at}`, `SUM(${cells.join(',')})`, STYLE.TOTAL),
      ]);
    }),
    row(totalsAt + scopes.length, [
      text(`A${totalsAt + scopes.length}`, words.totalEnergy, STYLE.TOTAL_LABEL),
      formula(
        `${column(ENERGY)}${totalsAt + scopes.length}`,
        `SUM(${column(ENERGY)}${FIRST}:${column(ENERGY)}${last})`,
        STYLE.TOTAL,
      ),
    ]),
  ];

  const lastColumn = column(EMISSIONS);
  const figures = sheet({
    columns: [44, 10, ...Array(12).fill(9), 12, 14, 16],
    frozen: { x: 2, y: FIRST - 1 },
    merges: [`A2:${lastColumn}2`, `A3:${lastColumn}3`],
    rows: [
      row(1, [text('A1', title, STYLE.TITLE)], 22),
      row(2, [text('A2', words.guide, STYLE.GUIDE)], 46),
      row(3, [text('A3', words.factorSet.replace('{label}', set.label), STYLE.GUIDE)]),
      row(FIRST - 1, [
        text(`A${FIRST - 1}`, words.source, STYLE.HEADING),
        text(`B${FIRST - 1}`, words.unit, STYLE.HEADING),
        ...words.months.map((month, index) => text(`${column(MONTHS + index)}${FIRST - 1}`, month, STYLE.HEADING)),
        text(`${column(TOTAL)}${FIRST - 1}`, words.total, STYLE.HEADING),
        text(`${column(ENERGY)}${FIRST - 1}`, words.energy, STYLE.HEADING),
        text(`${column(EMISSIONS)}${FIRST - 1}`, words.emissions, STYLE.HEADING),
      ], 30),
      ...figureRows,
      ...totals,
    ],
  });

  const factorSheet = sheet({
    columns: [44, 10, 16, 16, 34, 120],
    frozen: { x: 0, y: 1 },
    rows: [
      row(1, [words.source, words.unit, words.perUnit, words.perMwh, words.scope, words.reference].map((heading, index) =>
        text(`${column(index)}1`, heading, STYLE.HEADING),
      ), 30),
      ...lines.map((line, index) => {
        const at = 2 + index;
        return row(at, [
          text(`A${at}`, calculator.sources[line.source.key]),
          text(`B${at}`, calculator.units[line.unit]),
          number(`C${at}`, line.perUnit, STYLE.FACTOR),
          number(`D${at}`, line.source.emissionFactor, STYLE.FACTOR),
          text(`E${at}`, calculator.scopes[line.source.ghgScope]),
          text(`F${at}`, line.source.reference),
        ]);
      }),
    ],
  });

  const NS = 'http://schemas.openxmlformats.org';
  return zip([
    [
      '[Content_Types].xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    ],
    [
      '_rels/.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="${NS}/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    ],
    [
      'docProps/core.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="${NS}/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(title)}</dc:title><dc:language>${locale}</dc:language><dc:creator>easyESG</dc:creator></cp:coreProperties>`,
    ],
    [
      'xl/workbook.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets><sheet name="${escapeXml(words.figuresSheet)}" sheetId="1" r:id="rId1"/><sheet name="${escapeXml(words.factorsSheet)}" sheetId="2" r:id="rId2"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', STYLES],
    ['xl/worksheets/sheet1.xml', figures],
    ['xl/worksheets/sheet2.xml', factorSheet],
  ]);
}

// ── Writing ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const styles = `${faces()}\n${readFileSync(join(SOURCES, 'document.css'), 'utf8')}`;

for (const download of manifest.downloads) {
  const locales = {};
  for (const locale of LOCALES) {
    const title = download.titles[locale];
    const file = `${download.key}.${locale}.${download.format}`;
    const bytes = download.format === 'pdf' ? await printPdf({ key: download.key, locale, title, styles }) : worksheet({ locale, title });
    writeFileSync(join(DOWNLOADS, file), bytes);
    locales[locale] = {
      title,
      format: download.format,
      ...(download.format === 'pdf' ? { pages: await pageCount(bytes) } : {}),
      file,
      sha256: sha256(bytes),
      bytes: bytes.length,
    };
    console.log(`${file}: ${bytes.length} bytes${locales[locale].pages === undefined ? '' : `, ${locales[locale].pages} p`}`);
  }
  writeFileSync(
    join(SEED, `help-download.${download.key}.json`),
    `${JSON.stringify({ order: download.order, locales }, null, 2)}\n`,
  );
}
