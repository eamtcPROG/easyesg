#!/usr/bin/env node
/**
 * Cuts the address fixture the dev and test stacks search from the full address files (task 292; README.md).
 *
 *     node infra/compose/geo/cut-fixture.mjs <moldova.jsonl.zst> <romania.jsonl.zst> > infra/compose/geo/fixture/addresses.jsonl
 *
 * **Real lines, thinned**: each place kept is the file's own, with its shape and every language but Romanian, Russian
 * and English taken off, so what a suite searches is read by the search exactly as the full files are. What is kept is
 * what a suite names: streets of Bălți the map fixture also draws, two of Chișinău, two villages of one name, a street
 * of Iași, and those places themselves.
 */
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { createZstdDecompress } from 'node:zlib';

const [moldova, romania] = process.argv.slice(2);
if (moldova === undefined || romania === undefined) {
  console.error('usage: cut-fixture.mjs <moldova.jsonl.zst> <romania.jsonl.zst>');
  process.exit(2);
}

const LANGUAGES = new Set(['ro', 'ru', 'en']);
const PLACES = new Set(['Bălți', 'Chișinău', 'Costești', 'Tocuz', 'Iași']);
const SETTLEMENTS = new Set(['city', 'town', 'village']);
const STREETS = [
  { city: 'Bălți', street: /^Strada (Ștefan cel Mare|Independenței|Alexandr Pușkin|Decebal)/u },
  { city: 'Chișinău', street: /^Strada (Columna|Alba Iulia)$/u },
  { city: 'Costești', street: /^Strada (Ștefan cel Mare|31 August)/u },
  { city: 'Iași', street: /^Strada (Alexandru Lăpușneanu|Lăpușneanu)/u },
];

const inPlainLanguages = (words) =>
  Object.fromEntries(
    Object.entries(words ?? {}).filter(([key]) => {
      const language = key.split(':')[1];
      return language === undefined || LANGUAGES.has(language);
    }),
  );

const wanted = (place) => {
  const { address = {}, name = {}, address_type: type } = place;
  if (place.osm_key === 'place' && SETTLEMENTS.has(place.osm_value) && PLACES.has(name['name:ro'] ?? name.name)) return true;
  const street = type === 'street' ? name.name : address.street;
  const city = address['city:ro'] ?? address.city;
  if (type !== 'street' && type !== 'house') return false;
  if (street === undefined) return false;
  return STREETS.some((entry) => entry.city === city && entry.street.test(street));
};

let header = false;
for (const file of [moldova, romania]) {
  const lines = createInterface({ input: createReadStream(file).pipe(createZstdDecompress()) });
  for await (const line of lines) {
    const record = JSON.parse(line);
    if (record.type === 'NominatimDumpFile' || record.type === 'CountryInfo') {
      if (header && record.type === 'NominatimDumpFile') continue;
      if (record.type === 'NominatimDumpFile') {
        header = true;
        console.log(JSON.stringify(record));
        continue;
      }
      if (file !== moldova) continue;
      const content = record.content
        .filter(({ country_code: code }) => code === 'md' || code === 'ro')
        .map((country) => ({ ...country, name: inPlainLanguages(country.name) }));
      if (content.length > 0) console.log(JSON.stringify({ ...record, content }));
      continue;
    }
    const content = [record.content].flat().filter(wanted);
    if (content.length === 0) continue;
    const thinned = content.map(({ geometry: _geometry, extra: _extra, ...place }) => ({
      ...place,
      name: inPlainLanguages(place.name),
      address: inPlainLanguages(place.address),
    }));
    console.log(JSON.stringify({ ...record, content: thinned }));
  }
}
