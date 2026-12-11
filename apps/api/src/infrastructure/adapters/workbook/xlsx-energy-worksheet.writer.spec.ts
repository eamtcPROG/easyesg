import { LOCALES } from '@easyesg/i18n';
import { readPart } from '@easyesg/xlsx-patch';
import type { LatestFactorSet } from '@api/contracts/latest-factor-set.port';
import { readFactorSetPayload } from '@api/modules/core/calculator/domain/factor-set-payload';
import { COMMITTED_CATALOGUES } from '@api/app/messages/committed-catalogues';
import { readSeedEntries } from '@api/testing/seed-configuration-store';
import { XlsxEnergyWorksheetWriter } from './xlsx-energy-worksheet.writer';
import { worksheetWords } from './energy-worksheet-words';

/** `core.calculator.words` as the committed catalogues hold it — the names S-09 and the worksheet share. */
interface CalculatorWords {
  readonly sources: Readonly<Record<string, string>>;
  readonly units: Readonly<Record<string, string>>;
}

/** A set of two sources over three lines — a fuel in two units at scope 1, electricity at scope 2. */
const SMALL_SET: LatestFactorSet = {
  country: 'md',
  revision: 4,
  label: '2027.1',
  sources: [
    {
      key: 'natural_gas',
      ghgScope: 'scope_1',
      emissionFactor: '0.202544',
      units: [
        { code: 'm3', megawattHours: '0.0095773' },
        { code: 'kWh', megawattHours: '0.001' },
      ],
      reference: 'IPCC 2006, natural gas',
    },
    {
      key: 'electricity',
      ghgScope: 'scope_2_location_based',
      emissionFactor: '0.437',
      units: [{ code: 'kWh', megawattHours: '0.001' }],
      reference: 'Moldova grid factor, 2027',
    },
  ],
};

/** The latest window of the committed Moldovan set, as `LatestFactorSetRepository` maps it. */
function seededSet(): LatestFactorSet {
  const windows = readSeedEntries().filter((entry) => entry.kind === 'emission_factor_set' && entry.scope === 'md');
  const latest = windows.sort((a, b) => (a.validFrom ?? '').localeCompare(b.validFrom ?? '')).at(-1);
  const reading = readFactorSetPayload(latest?.payload);
  if (!reading.readable) throw new Error(reading.reason);
  return {
    country: 'md',
    revision: latest?.revision ?? 0,
    label: reading.label,
    sources: [...reading.sources.values()].map((source) => ({
      key: source.key,
      ghgScope: source.ghgScope,
      emissionFactor: source.emissionFactor,
      units: [...source.units].map(([code, megawattHours]) => ({ code, megawattHours })),
      reference: source.reference,
    })),
  };
}

/** One sheet's cells by reference: a number's `<v>`, an inline string's `<t>`, a formula's `<f>` marked `=`. */
function cellsOf(workbook: Uint8Array, sheet: number): Map<string, string> {
  const xml = readPart(workbook, `xl/worksheets/sheet${sheet}.xml`) ?? '';
  const decode = (text: string) =>
    text.replace(/&lt;/gu, '<').replace(/&gt;/gu, '>').replace(/&quot;/gu, '"').replace(/&amp;/gu, '&');
  const cells = new Map<string, string>();
  for (const [, reference, body = ''] of xml.matchAll(/<c r="([A-Z]+\d+)"[^>]*?(?:\/>|>(.*?)<\/c>)/gsu)) {
    const formula = /<f>(.*?)<\/f>/su.exec(body)?.[1];
    const text = /<t[^>]*>(.*?)<\/t>/su.exec(body)?.[1];
    const value = /<v>(.*?)<\/v>/su.exec(body)?.[1];
    cells.set(reference, formula !== undefined ? `=${decode(formula)}` : decode(text ?? value ?? ''));
  }
  return cells;
}

describe('XlsxEnergyWorksheetWriter (task 266)', () => {
  const writer = new XlsxEnergyWorksheetWriter();

  it('lists each line of the set on the factors sheet, its MWh per unit and its tonnes per MWh as published', () => {
    const { bytes } = writer.write({ set: SMALL_SET, locale: 'en' });
    const factors = cellsOf(bytes, 2);
    const words = worksheetWords('en');
    expect([2, 3, 4].map((row) => ['A', 'B', 'C', 'D', 'E', 'F'].map((column) => factors.get(`${column}${row}`)))).toEqual([
      [words.sourceName('natural_gas'), words.unitName('m3'), '0.0095773', '0.202544', words.scopeName('scope_1'), 'IPCC 2006, natural gas'],
      [words.sourceName('natural_gas'), words.unitName('kWh'), '0.001', '0.202544', words.scopeName('scope_1'), 'IPCC 2006, natural gas'],
      [
        words.sourceName('electricity'),
        words.unitName('kWh'),
        '0.001',
        '0.437',
        words.scopeName('scope_2_location_based'),
        'Moldova grid factor, 2027',
      ],
    ]);
    expect(factors.has('A5')).toBe(false);
  });

  it('computes each line from its own months and its own factors’ row, and totals each scope it uses', () => {
    const { bytes } = writer.write({ set: SMALL_SET, locale: 'en' });
    const figures = cellsOf(bytes, 1);
    const words = worksheetWords('en');
    const factors = `'${words.factorsSheet}'`;
    expect([6, 7, 8].map((row) => [figures.get(`O${row}`), figures.get(`P${row}`), figures.get(`Q${row}`)])).toEqual([
      ['=SUM(C6:N6)', `=O6*${factors}!C2`, `=P6*${factors}!D2`],
      ['=SUM(C7:N7)', `=O7*${factors}!C3`, `=P7*${factors}!D3`],
      ['=SUM(C8:N8)', `=O8*${factors}!C4`, `=P8*${factors}!D4`],
    ]);
    // The totals sit a row below the last line: scope 1's two lines, scope 2's one, then the energy.
    expect([10, 11, 12].map((row) => [figures.get(`A${row}`), figures.get(`P${row}`) ?? figures.get(`Q${row}`)])).toEqual([
      [`${words.scopeName('scope_1')} — ${words.emissions}`, '=SUM(Q6,Q7)'],
      [`${words.scopeName('scope_2_location_based')} — ${words.emissions}`, '=SUM(Q8)'],
      [words.totalEnergy, '=SUM(P6:P8)'],
    ]);
  });

  it('names the set it computes with, and leaves the twelve months for the reader', () => {
    const { bytes } = writer.write({ set: SMALL_SET, locale: 'ro' });
    const figures = cellsOf(bytes, 1);
    expect(figures.get('A3')).toBe(worksheetWords('ro').factorSet('2027.1'));
    expect(figures.get('A3')).toContain('2027.1');
    expect(['C', 'H', 'N'].map((column) => figures.get(`${column}6`))).toEqual(['', '', '']);
  });

  it('writes the same bytes for the same set and language, so an unchanged set publishes nothing', () => {
    const first = writer.write({ set: SMALL_SET, locale: 'ru' });
    const second = writer.write({ set: SMALL_SET, locale: 'ru' });
    expect(Buffer.from(second.bytes).equals(Buffer.from(first.bytes))).toBe(true);
    const moved = writer.write({ set: { ...SMALL_SET, label: '2027.2' }, locale: 'ru' });
    expect(Buffer.from(moved.bytes).equals(Buffer.from(first.bytes))).toBe(false);
  });

  it('names a source this release does not word neutrally, and a unit by its code', () => {
    const set: LatestFactorSet = {
      ...SMALL_SET,
      sources: [{ ...SMALL_SET.sources[0], key: 'peat', units: [{ code: 'GJ', megawattHours: '0.2777778' }] }],
    };
    const factors = cellsOf(writer.write({ set, locale: 'en' }).bytes, 2);
    expect([factors.get('A2'), factors.get('B2')]).toEqual([worksheetWords('en').sourceName('peat'), 'GJ']);
    expect(factors.get('A2')).not.toContain('peat');
  });

  describe.each(LOCALES)('in %s, over the factor set the seed carries', (locale) => {
    const set = seededSet();
    const { title, bytes } = writer.write({ set, locale });
    const words = worksheetWords(locale);

    it('words every source and unit it lists, none falling back', () => {
      const shared = (COMMITTED_CATALOGUES[locale] as unknown as { core: { calculator: { words: CalculatorWords } } }).core.calculator.words;
      const lines = set.sources.flatMap((source) => source.units.map((unit) => ({ source: source.key, unit: unit.code })));
      expect(lines.filter((line) => !(line.source in shared.sources) || !(line.unit in shared.units))).toEqual([]);
      const factors = cellsOf(bytes, 2);
      expect(lines.map((_, index) => factors.get(`A${index + 2}`))).toEqual(
        lines.map((line) => shared.sources[line.source]),
      );
    });

    it('titles the file in its language and says so in its properties', () => {
      expect(title).toBe(words.title);
      const core = readPart(bytes, 'docProps/core.xml') ?? '';
      expect(core).toContain(`<dc:language>${locale}</dc:language>`);
      expect(readPart(bytes, 'xl/workbook.xml')).toContain(`name="${words.figuresSheet}"`);
    });
  });
});
