import type { DisclosureField } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { writeKey } from './autosave-state';
import { enteredParts, isRowTotal, sameParts, WORKED_OUT, workedOutAs } from './worked-out';

/** How a figure the platform works out from other answers is drawn, and what it was added up from (task 290). */
const source = (key: string, dimensionKey: string | null) =>
  ({ source: 'disclosure', key, label: key, module: 'B3', dimensionKey }) as DisclosureField['derivedFrom'][number];

const at = (elementKey: string, dimensionKey: string) => writeKey({ elementKey, dimensionKey, ordinal: 0 });

const field = (over: Partial<DisclosureField>): DisclosureField =>
  ({ elementKey: 'Fuels', dimensionKey: 'Total', ordinal: 0, derived: true, summed: true, unitCodes: [], derivedFrom: [], ...over }) as DisclosureField;

const energy = field({ derivedFrom: [source('Fuels', 'Renewable'), source('Fuels', 'NonRenewable')] });

describe('workedOutAs', () => {
  it('draws a sum as a sum, an emission’s total as a figure, and anything else as a ratio', () => {
    expect(workedOutAs(energy)).toBe(WORKED_OUT.SUM);
    expect(workedOutAs(field({ unitCodes: ['tCO2e'] }))).toBe(WORKED_OUT.EMISSION);
    expect(workedOutAs(field({ summed: false }))).toBe(WORKED_OUT.RATIO);
    expect(workedOutAs(field({ derived: false, summed: false }))).toBeNull();
  });

  it('knows a total that stands beside its parts from one with a card of its own', () => {
    expect(isRowTotal(energy)).toBe(true);
    expect(isRowTotal(field({ dimensionKey: '' }))).toBe(false);
    expect(isRowTotal(field({ unitCodes: ['tCO2e'] }))).toBe(false);
  });
});

describe('enteredParts', () => {
  const served = new Map([
    [at('Fuels', 'Renewable'), '120'],
    [at('Fuels', 'NonRenewable'), null],
  ]);

  it('lists what was entered, in the order it is added, and leaves out what was not', () => {
    expect(enteredParts({ field: energy, served, committed: {} })).toEqual([{ elementKey: 'Fuels', value: '120' }]);
  });

  it('takes an answer as acknowledged over the one the step was read with', () => {
    const committed = { [at('Fuels', 'NonRenewable')]: { valueNumeric: '380' }, [at('Fuels', 'Renewable')]: { valueNumeric: null } };
    expect(enteredParts({ field: energy, served, committed })).toEqual([{ elementKey: 'Fuels', value: '380' }]);
  });

  // The store keeps a formula's parts by name, so what reaches here is not the order they are read on the page.
  it('says the parts in the order the step asks them', () => {
    const waste = field({
      elementKey: 'Mass',
      dimensionKey: 'Paper',
      derivedFrom: [source('Disposed', null), source('Recycled', null)],
    });
    const asked = new Map([
      [at('Recycled', 'Paper'), '4200'],
      [at('Disposed', 'Paper'), '300'],
    ]);
    expect(enteredParts({ field: waste, served: asked, committed: {} }).map((part) => part.value)).toEqual(['4200', '300']);
  });

  it('reads a part on the total’s own row where the source names no member', () => {
    const waste = field({ elementKey: 'Mass', dimensionKey: 'Paper', derivedFrom: [source('Recycled', null)] });
    const held = new Map([[at('Recycled', 'Paper'), '2']]);
    expect(enteredParts({ field: waste, served: held, committed: {} })).toEqual([{ elementKey: 'Recycled', value: '2' }]);
  });

  // B7's ordinary path: the step was read with the row unassigned, and the reporter names its entry in the browser.
  it('finds the parts of a row named since the step was read, in the order the unnamed row asks them', () => {
    const waste = field({
      elementKey: 'Mass',
      dimensionKey: 'Paper',
      derivedFrom: [source('Disposed', null), source('Recycled', null)],
    });
    const unnamed = new Map([
      [at('Recycled', ''), null],
      [at('Disposed', ''), null],
    ]);
    const committed = { [at('Disposed', 'Paper')]: { valueNumeric: '300' }, [at('Recycled', 'Paper')]: { valueNumeric: '4200' } };
    expect(enteredParts({ field: waste, served: unnamed, committed })).toEqual([
      { elementKey: 'Recycled', value: '4200' },
      { elementKey: 'Disposed', value: '300' },
    ]);
  });
});

describe('sameParts', () => {
  it('compares by what is said', () => {
    expect(sameParts([{ elementKey: 'A', value: '1' }], [{ elementKey: 'A', value: '1' }])).toBe(true);
    expect(sameParts([{ elementKey: 'A', value: '1' }], [{ elementKey: 'A', value: '2' }])).toBe(false);
    expect(sameParts([{ elementKey: 'A', value: '1' }], [])).toBe(false);
  });
});
