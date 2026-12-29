import type { DisclosureDefault } from '../models/wizard-step.model';
import { aStoredValue, anElement } from '../testing/step-read.fakes';
import { valuesToClear } from './removed-row';

/** Task 313: what removing one row of a list empties. No database, no container. */
const SITES = 'IdentifierOfSiteTypedAxis';
const WASTE = 'TypeOfWasteAxis';
const ADDRESS = anElement({ key: 'AddressOfSite', axes: [SITES] });
const CITY = anElement({ key: 'CityOfSite', axes: [SITES] });
const AREA = anElement({ key: 'AreaOfSite', axes: [SITES] });
const RECYCLED = anElement({ key: 'WasteRecycled', axes: [WASTE] });
const TOTAL = anElement({ key: 'WasteTotal', axes: [WASTE] });
const HEADCOUNT = anElement({ key: 'NumberOfEmployees' });

const given: DisclosureDefault = { valueText: 'str. Morii 3', valueNumeric: null, valueBoolean: null, valueDate: null };
const NONE = { elements: [ADDRESS, CITY, AREA, RECYCLED, TOTAL, HEADCOUNT], stored: [], given: new Map(), derived: new Set<string>() };

describe('valuesToClear', () => {
  it('empties every answer the row holds, on every step that asks about it, and no other row’s', () => {
    const stored = [
      aStoredValue({ elementKey: 'CityOfSite', ordinal: 1, valueText: 'Bălți' }),
      aStoredValue({ elementKey: 'AreaOfSite', ordinal: 1, valueNumeric: '12' }),
      aStoredValue({ elementKey: 'CityOfSite', ordinal: 0, valueText: 'Soroca' }),
      aStoredValue({ elementKey: 'NumberOfEmployees', ordinal: 0, valueNumeric: '9' }),
    ];

    expect(valuesToClear({ ...NONE, row: { axis: SITES, ordinal: 1 }, stored })).toEqual([
      { elementKey: 'CityOfSite', dimensionKey: '', ordinal: 1 },
      { elementKey: 'AreaOfSite', dimensionKey: '', ordinal: 1 },
    ]);
  });

  it('leaves alone what already holds nothing, so removing a row twice changes nothing', () => {
    const stored = [aStoredValue({ elementKey: 'CityOfSite', ordinal: 1, valueText: null })];

    expect(valuesToClear({ ...NONE, row: { axis: SITES, ordinal: 1 }, stored })).toEqual([]);
  });

  it('writes nothing over each field the company record gives the row, one it gives no value included', () => {
    const record = new Map([
      ['AddressOfSite', [given, given]],
      ['CityOfSite', [given, null]],
    ]);
    const stored = [aStoredValue({ elementKey: 'AddressOfSite', ordinal: 1, valueText: 'str. Morii 3' })];

    expect(valuesToClear({ ...NONE, row: { axis: SITES, ordinal: 1 }, stored, given: record })).toEqual([
      { elementKey: 'AddressOfSite', dimensionKey: '', ordinal: 1 },
      { elementKey: 'CityOfSite', dimensionKey: '', ordinal: 1 },
    ]);
  });

  it('empties a kind chosen from a list by its member, leaving its worked-out total to the platform', () => {
    const stored = [
      aStoredValue({ elementKey: 'WasteRecycled', dimensionKey: 'PaperMember', valueNumeric: '3' }),
      aStoredValue({ elementKey: 'WasteTotal', dimensionKey: 'PaperMember', valueNumeric: '3' }),
      aStoredValue({ elementKey: 'WasteRecycled', dimensionKey: 'GlassMember', valueNumeric: '1' }),
    ];

    expect(
      valuesToClear({ ...NONE, row: { axis: WASTE, member: 'PaperMember' }, stored, derived: new Set(['WasteTotal']) }),
    ).toEqual([{ elementKey: 'WasteRecycled', dimensionKey: 'PaperMember', ordinal: 0 }]);
  });
});
