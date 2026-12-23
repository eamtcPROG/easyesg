/**
 * Turns the National Bureau of Statistics' two workbooks into the CAEM Rev. 2.1 artefacts (task 297;
 * `architecture.md` §12.5.6's task-297 row).
 *
 *     node tools/extract-caem-classifier.mjs
 *
 * It writes `config/seed/nace-code.md.2.1.json` — the classifier, each code with the bureau's Romanian and Russian
 * names and EFRAG's English — and `config/seed/nace-correspondence.md.2_2.1.json`, what each CAEM Rev. 2 code became.
 * Both come from files the repository holds: `config/caem/`, whose README says where they are from, and EFRAG's own
 * classification in `config/seed/`. **Regenerate, never hand-edit**: a correction the bureau publishes is a new
 * workbook in `config/caem/` and a new run of this script.
 *
 * ## It asserts rather than defaults
 *
 * The classifier must hold exactly the codes EFRAG's classification holds, in every registered version of it, since
 * B1 names EFRAG's members by these codes; every code must carry both names; the correspondence must start from
 * exactly the CAEM Rev. 2 codes and lead only to Rev. 2.1 codes. A run that cannot say so fails, because a code
 * missing here is an activity shown in English to a Romanian reader, or one whose successor nobody is offered.
 *
 * **The one row it leaves out** is the correspondence's last, `*` → `46.89`: a marker the bureau left in the sheet,
 * naming no code. Any other row that is not a pair of codes fails the run.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readPart } from '../packages/xlsx-patch/dist/esm/index.js';

const ROOT = resolve(import.meta.dirname, '..');
const SEED = join(ROOT, 'config/seed');
const CLASSIFIER_FILE = 'config/caem/CAEM-Rev-2.1.xlsx';
const CORRESPONDENCE_FILE = 'config/caem/Tabele-corespondenta.xlsx';
const FROM = '2';
const TO = '2.1';
/** A section letter, or a division, a group or a class. */
const CODE = /^(?:[A-V]|\d{2}(?:\.\d{1,2})?)$/;

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const fail = (message) => {
  console.error(`extract-caem-classifier: ${message}`);
  process.exit(1);
};

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescape = (text) => text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => ENTITIES[name]);

/** The first sheet's rows, each a list of its cells' texts in column order. */
const rowsOf = (path) => {
  const workbook = new Uint8Array(readFileSync(join(ROOT, path)));
  const shared = [...(readPart(workbook, 'xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(([, si]) =>
    unescape([...si.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(([, text]) => text).join('')),
  );
  const sheet = readPart(workbook, 'xl/worksheets/sheet1.xml');
  if (sheet === null) fail(`${path} has no first sheet`);
  return [...sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map(([, row]) =>
    [...row.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(([, attributes, body]) => {
      const value = /<v>([\s\S]*?)<\/v>/.exec(body ?? '')?.[1];
      if (value === undefined) return '';
      if (/\bt="s"/.test(attributes)) return shared[Number(value)];
      return fail(`${path} holds a cell that is not text (${value}); a code read as a number loses its zeros`);
    }),
  );
};

/** The bureau's cells carry stray spaces, and its names run of spaces inside; a name is one line of single spaces. */
const tidy = (text) => text.replace(/\s+/g, ' ').trim();

const difference = (a, b) => [...a].filter((code) => !b.has(code));

// ── The classifier ──────────────────────────────────────────────────────────────────────────────
const classifications = readdirSync(SEED)
  .filter((file) => file.startsWith('vsme-nace-classification.'))
  .sort()
  .map((file) => ({ file, members: Object.values(json(join(SEED, file)).members) }));
if (classifications.length === 0) fail('no EFRAG classification is registered to take the English names from');
const english = new Map(classifications.at(-1).members.map((member) => [member.code, member.labels.en]));

const [, ...classifierRows] = rowsOf(CLASSIFIER_FILE);
const names = new Map();
for (const [code, ro, ru] of classifierRows.map((row) => row.map(tidy))) {
  if (!code && !ro && !ru) continue;
  if (!CODE.test(code)) fail(`"${code}" is not a code`);
  if (names.has(code)) fail(`${code} appears twice`);
  if (!ro || !ru) fail(`${code} has no ${ro ? 'Russian' : 'Romanian'} name`);
  // Romanian is written with comma-below ș and ț (UX); the bureau's own text already is.
  if (/[şţŞŢ]/.test(ro)) fail(`${code}'s Romanian name uses the cedilla letters`);
  names.set(code, { ro, en: english.get(code), ru });
}
for (const { file, members } of classifications) {
  const published = new Set(members.map((member) => member.code));
  const missing = difference(published, names);
  const extra = difference(names.keys(), published);
  if (missing.length > 0 || extra.length > 0) {
    fail(`the bureau's codes and ${file}'s differ: missing ${missing.join(' ') || 'none'}, extra ${extra.join(' ') || 'none'}`);
  }
}

// ── The correspondence ──────────────────────────────────────────────────────────────────────────
const earlier = new Set(Object.keys(json(join(SEED, `nace-code.md.${FROM}.json`)).codes));
const [, ...pairs] = rowsOf(CORRESPONDENCE_FILE);
const successors = new Map();
for (const [from, to] of pairs.map((row) => row.map(tidy))) {
  if (from === '*' && to === '46.89') continue;
  if (!earlier.has(from)) fail(`the correspondence starts from "${from}", which is no CAEM Rev. ${FROM} code`);
  if (!names.has(to)) fail(`the correspondence leads from ${from} to "${to}", which is no CAEM Rev. ${TO} code`);
  successors.set(from, [...(successors.get(from) ?? []), to]);
}
const without = difference(earlier, successors);
if (without.length > 0) fail(`the correspondence says nothing about ${without.join(' ')}`);

// ── Written ─────────────────────────────────────────────────────────────────────────────────────
const inCodeOrder = (map, valueOf) =>
  Object.fromEntries([...map].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([code, value]) => [code, valueOf(value)]));
const write = (name, payload) => writeFileSync(join(SEED, name), `${JSON.stringify(payload, null, 2)}\n`);

// A code's keys that look like whole numbers ("01" does not, "10" does) are moved to the front by JavaScript itself,
// so the file's order is not the classifier's; the api sorts what it reads.
write(`nace-code.md.${TO}.json`, {
  classifier: `CAEM Rev.${TO}`,
  revision: TO,
  codes: inCodeOrder(names, (labels) => labels),
});
write(`nace-correspondence.md.${FROM}_${TO}.json`, {
  from: FROM,
  to: TO,
  successors: inCodeOrder(successors, (codes) => [...new Set(codes)].sort()),
});
console.log(`CAEM Rev. ${TO}: ${names.size} codes; correspondence: ${successors.size} codes of Rev. ${FROM}`);
