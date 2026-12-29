import { aStoredValue, anElement } from '../testing/step-read.fakes';
import { atStandingRow, listRows, rowPosition, rowStands } from './list-rows';

/** Task 313: which rows a report's lists hold, for what is said about one of them. No database, no container. */
const SITES = 'IdentifierOfSiteTypedAxis';
const WASTE = 'TypeOfWasteAxis';
const at = (elementKey: string, over: { dimensionKey?: string; ordinal?: number } = {}) => ({ elementKey, dimensionKey: '', ordinal: 0, ...over });

const rows = listRows({
  elements: [
    anElement({ key: 'AddressOfSite', axes: [SITES] }),
    anElement({ key: 'AreaOfSite', axes: [SITES] }),
    anElement({ key: 'NameOfMaterial', axes: ['IdentifierOfMaterialTypedAxis'] }),
    anElement({ key: 'WasteRecycled', axes: [WASTE] }),
    anElement({ key: 'WasteDisposed', axes: [WASTE] }),
    anElement({ key: 'EnergyFromFuels', axes: ['BreakdownAxis'] }),
    anElement({ key: 'NumberOfEmployees' }),
  ],
  typedAxisOf: (element) => element.axes.find((axis) => axis.endsWith('TypedAxis')) ?? null,
  ordinalsOf: new Map([[SITES, new Set([1, 3])]]),
  classificationAxes: new Set([WASTE]),
  byElement: new Map([['WasteRecycled', [aStoredValue({ elementKey: 'WasteRecycled', dimensionKey: 'PaperMember', valueNumeric: '3' })]]]),
});

describe('the rows of a report’s lists', () => {
  it('holds a row for every element on the list, whichever of them answers it', () => {
    expect(rowStands({ rows, address: at('AreaOfSite', { ordinal: 3 }) })).toBe(true);
    expect(rowStands({ rows, address: at('AreaOfSite', { ordinal: 0 }) })).toBe(false);
    expect(rowStands({ rows, address: at('WasteDisposed', { dimensionKey: 'PaperMember' }) })).toBe(true);
    expect(rowStands({ rows, address: at('WasteDisposed', { dimensionKey: 'GlassMember' }) })).toBe(false);
  });

  it('holds the one blank row a list with nothing in it shows', () => {
    expect(rowStands({ rows, address: at('NameOfMaterial') })).toBe(true);
    expect(rowStands({ rows, address: at('NameOfMaterial', { ordinal: 1 }) })).toBe(false);
    expect(rowStands({ rows, address: at('WasteRecycled') })).toBe(true);
  });

  it('says nothing about a field on no list, or on one whose rows the standard fixes', () => {
    expect(rowStands({ rows, address: at('NumberOfEmployees') })).toBe(true);
    expect(rowStands({ rows, address: at('EnergyFromFuels', { dimensionKey: 'RenewableMember' }) })).toBe(true);
  });

  it('numbers a row by its place in the list, and only where the list is numbered', () => {
    expect(rowPosition({ rows, address: at('AddressOfSite', { ordinal: 3 }) })).toBe(2);
    expect(rowPosition({ rows, address: at('AddressOfSite', { ordinal: 0 }) })).toBeNull();
    expect(rowPosition({ rows, address: at('WasteRecycled', { dimensionKey: 'PaperMember' }) })).toBeNull();
    expect(rowPosition({ rows, address: at('NumberOfEmployees') })).toBeNull();
  });

  it('leads what is said of a whole list to the first row it still has', () => {
    expect(atStandingRow({ rows, address: at('AddressOfSite') })).toEqual(at('AddressOfSite', { ordinal: 1 }));
    expect(atStandingRow({ rows, address: at('AddressOfSite', { ordinal: 3 }) })).toEqual(at('AddressOfSite', { ordinal: 3 }));
    expect(atStandingRow({ rows, address: at('NumberOfEmployees') })).toEqual(at('NumberOfEmployees'));
  });
});
