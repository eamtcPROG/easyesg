#!/usr/bin/env node
/**
 * Writes the Russian names an address search cannot reach by respelling alone (task 292; README.md): the towns and the
 * streets whose Russian name is another word than their Romanian one — *Бельцы* is Bălți, *улица Мира* is Strada Păcii —
 * read from the address files themselves, which name most of Moldova in both.
 *
 *     node infra/compose/geo/russian-names.mjs <moldova.jsonl.zst> <romania.jsonl.zst> \
 *       > apps/api/src/modules/core/location/domain/russian-names.ts
 *
 * **A street is listed only where the files say so often enough to trust**: at least ten streets carry that pair, and it
 * is what at least two in five of the streets with that Russian name are called. A name that respells to the right
 * Romanian one is left out, so the list holds what respelling cannot do and nothing else.
 */
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { createZstdDecompress } from 'node:zlib';
import { respellWord } from '../../../apps/api/src/modules/core/location/domain/respell-word.ts';

const [moldova, romania] = process.argv.slice(2);
if (moldova === undefined || romania === undefined) {
  console.error('usage: russian-names.mjs <moldova.jsonl.zst> <romania.jsonl.zst>');
  process.exit(2);
}

const STREETS_AT_LEAST = 10;
const SHARE_AT_LEAST = 0.4;
const SETTLEMENTS = new Set(['city', 'town', 'village', 'municipality']);

const folded = (words) =>
  words.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const cyrillic = (words) => /\p{Script=Cyrillic}/u.test(words);

const RUSSIAN_KIND = /^(улица|переулок|бульвар|проспект|площадь|аллея) | (улица|переулок|бульвар|проспект|площадь|аллея)$/u;
const ROMANIAN_KIND = /^(strada|stradela|bulevardul|piata|aleea|soseaua|prospectul|fundatura) /u;

const towns = new Map();
const streets = new Map();

const readTown = (place, country) => {
  if (place.osm_key !== 'place' || !SETTLEMENTS.has(place.osm_value)) return;
  if (country === 'ro' && place.osm_value === 'village') return;
  const russian = place.name?.['name:ru'];
  const romanian = place.name?.['name:ro'] ?? place.name?.name;
  if (russian === undefined || romanian === undefined || !cyrillic(russian) || cyrillic(romanian)) return;
  if (/совет/iu.test(russian)) return;
  const key = folded(russian);
  const known = towns.get(key);
  if (known !== undefined && known.importance >= place.importance) return;
  towns.set(key, { romanian: folded(romanian).replace(/^(municipiul|orasul) /u, ''), importance: place.importance });
};

const readStreet = (place) => {
  if (place.address_type !== 'street') return;
  const russian = folded(place.name?.['name:ru'] ?? '');
  const romanian = folded(place.name?.['name:ro'] ?? place.name?.name ?? '');
  if (!RUSSIAN_KIND.test(russian) || !ROMANIAN_KIND.test(romanian) || cyrillic(romanian)) return;
  const key = russian.replace(RUSSIAN_KIND, '').trim();
  const pairs = streets.get(key) ?? new Map();
  const name = romanian.replace(ROMANIAN_KIND, '');
  pairs.set(name, (pairs.get(name) ?? 0) + 1);
  streets.set(key, pairs);
};

for (const [country, file] of [['md', moldova], ['ro', romania]]) {
  const lines = createInterface({ input: createReadStream(file).pipe(createZstdDecompress()) });
  for await (const line of lines) {
    if (!line.includes('name:ru')) continue;
    const record = JSON.parse(line);
    if (record.type !== 'Place') continue;
    for (const place of [record.content].flat()) {
      readTown(place, country);
      if (country === 'md') readStreet(place);
    }
  }
}

const respelled = (key) => folded(key.split(' ').map(respellWord).join(' '));

const townRows = [...towns].map(([key, { romanian }]) => [key, romanian]).filter(([key, name]) => respelled(key) !== name);
const streetRows = [...streets].flatMap(([key, pairs]) => {
  const total = [...pairs.values()].reduce((sum, count) => sum + count, 0);
  const [name, count] = [...pairs].sort((one, other) => other[1] - one[1])[0];
  const trusted = count >= STREETS_AT_LEAST && count / total >= SHARE_AT_LEAST;
  return trusted && key.length > 2 && respelled(key) !== name ? [[key, name]] : [];
});
console.error(`${townRows.length} towns, ${streetRows.length} streets`);

const listed = (name, about, rows) =>
  [
    `/** ${about} */`,
    `export const ${name}: ReadonlyMap<string, string> = new Map([`,
    ...rows
      .sort(([one], [other]) => (one < other ? -1 : 1))
      .map(([key, romanian]) => `  ['${key}', '${romanian}'],`),
    ']);',
  ].join('\n');

console.log(`/**
 * The towns and streets whose Russian name is another word than their Romanian one (task 292) — **generated** by
 * \`infra/compose/geo/russian-names.mjs\` from OpenStreetMap's own names of them, never edited by hand. Both sides are
 * without capitals or marks, as the search compares them.
 *
 * © OpenStreetMap contributors, under the Open Database License.
 */
/* eslint-disable sonarjs/no-duplicate-string -- data: one Romanian name answers several Russian ones. */
`);
console.log(listed('RUSSIAN_TOWNS', 'A town or a village, by its Russian name.', townRows));
console.log('');
console.log(listed('RUSSIAN_STREETS', 'A street, by its Russian name without the word for street.', streetRows));
