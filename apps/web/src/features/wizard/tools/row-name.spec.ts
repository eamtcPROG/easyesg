import { describe, expect, it } from 'vitest';
import { siteField, siteRow } from '@/test/site-fixture';
import { AUTOSAVE_EVENT, autosaveReducer, initialAutosaveState } from './autosave-state';
import { givenNameIn } from './row-name';
import { STEP_ENTRY, type StepGroupEntry } from './step-layout';
import { TYPED_AXIS } from './typed-axis';
import { writeFor } from './values';

const state = initialAutosaveState({ online: true });
const row = (over: Partial<StepGroupEntry>): StepGroupEntry => ({
  kind: STEP_ENTRY.GROUP,
  axis: TYPED_AXIS.SITE,
  ordinal: 0,
  fields: [],
  ...over,
});

/** What the report calls a row, beside its number (task 313). */
describe('givenNameIn', () => {
  it('names one of B1’s sites by its address or town as they stand now', () => {
    const site = row({ fields: siteRow() });
    expect(givenNameIn({ state, row: site })).toBeNull();

    const city = site.fields.find((field) => field.elementKey === 'CityOfSite');
    if (city === undefined) throw new Error('the fixture asks for the town');
    const typed = autosaveReducer(state, { type: AUTOSAVE_EVENT.CHANGED, write: writeFor(city, 'Orhei') });
    expect(givenNameIn({ state: typed, row: site })).toBe('Orhei');
  });

  it('names any other row as the api does — a site on B5 by what B1 calls it', () => {
    const area = siteField({ elementKey: 'AreaOfSiteNearBiodiversitySensitiveArea', dimensionLabel: 'Orhei' });
    expect(givenNameIn({ state, row: row({ fields: [area] }) })).toBe('Orhei');
  });

  it('leaves a row named by its member to that name', () => {
    const pollutant = {
      kind: STEP_ENTRY.CLASSIFICATION,
      axis: 'TypeOfPollutantAxis',
      dimensionKey: 'AsbestosMember',
      fields: [siteField({ elementKey: 'AmountOfEmissionToAir', dimensionLabel: 'Azbest' })],
    } as const;
    expect(givenNameIn({ state, row: pollutant })).toBeNull();
  });
});
