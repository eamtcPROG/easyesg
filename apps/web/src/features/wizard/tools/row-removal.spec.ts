import { describe, expect, it } from 'vitest';
import { siteField, siteRow } from '@/test/site-fixture';
import { AUTOSAVE_EVENT, autosaveReducer, initialAutosaveState } from './autosave-state';
import { ROW_REMOVAL, removedRowOf, rowHoldsAnswer, rowRemoval } from './row-removal';
import { STEP_ENTRY, type StepClassificationEntry, type StepGroupEntry } from './step-layout';
import { TYPED_AXIS } from './typed-axis';
import { writeFor } from './values';

const state = initialAutosaveState({ online: true });
const POLLUTANTS = 'TypeOfPollutantAxis';
const pollutant = (over: Partial<StepClassificationEntry> = {}): StepClassificationEntry => ({
  kind: STEP_ENTRY.CLASSIFICATION,
  axis: POLLUTANTS,
  dimensionKey: '',
  fields: [siteField({ elementKey: 'AmountOfEmissionToAir', axes: [POLLUTANTS] })],
  ...over,
});
const site = (over: Partial<StepGroupEntry> = {}): StepGroupEntry => ({
  kind: STEP_ENTRY.GROUP,
  axis: TYPED_AXIS.SITE,
  ordinal: 0,
  fields: siteRow(),
  ...over,
});

/** What a press of *Remove* does to a row (task 313). */
describe('rowRemoval', () => {
  it('is not offered on the only row while it holds nothing: there is nothing to take away', () => {
    expect(rowRemoval({ row: site(), of: 1, answered: false })).toBe(ROW_REMOVAL.NOT_OFFERED);
  });

  it('asks before the only row’s answers go', () => {
    expect(rowRemoval({ row: site(), of: 1, answered: true })).toBe(ROW_REMOVAL.ASKED);
  });

  it('takes an added row away at once while it holds nothing', () => {
    expect(rowRemoval({ row: site({ added: 1 }), of: 2, answered: false })).toBe(ROW_REMOVAL.AT_ONCE);
    expect(rowRemoval({ row: site({ added: 1 }), of: 2, answered: true })).toBe(ROW_REMOVAL.ASKED);
  });

  it('asks of a row the step was read with, though it looks empty: another step may hold its answers', () => {
    // B1 draws a site B5 answered for with nothing in it.
    expect(rowRemoval({ row: site(), of: 2, answered: false })).toBe(ROW_REMOVAL.ASKED);
  });
});

describe('rowRemoval — a row named by a member', () => {
  it('takes a row read with no member away at once: nothing is stored under a name it never had', () => {
    expect(rowRemoval({ row: pollutant(), of: 2, answered: false })).toBe(ROW_REMOVAL.AT_ONCE);
    expect(rowRemoval({ row: pollutant({ chosen: 'AsbestosMember' }), of: 2, answered: false })).toBe(ROW_REMOVAL.AT_ONCE);
    expect(rowRemoval({ row: pollutant({ dimensionKey: 'AsbestosMember' }), of: 2, answered: false })).toBe(
      ROW_REMOVAL.ASKED,
    );
  });
});

describe('removedRowOf', () => {
  it('names a numbered row by its ordinal and a named one by its member, as the api keys each', () => {
    expect(removedRowOf(site({ ordinal: 2 }))).toEqual({ axis: TYPED_AXIS.SITE, ordinal: 2 });
    expect(removedRowOf(pollutant({ dimensionKey: 'AsbestosMember' }))).toEqual({
      axis: POLLUTANTS,
      member: 'AsbestosMember',
    });
    expect(removedRowOf(pollutant({ added: 0, chosen: 'AsbestosMember' }))).toEqual({
      axis: POLLUTANTS,
      member: 'AsbestosMember',
    });
  });
});

describe('rowHoldsAnswer', () => {
  it('reads each question as it stands: stored, on its way, or emptied since', () => {
    const row = site({ fields: siteRow({ CITY: 'Orhei' }) });
    expect(rowHoldsAnswer({ state, row: site() })).toBe(false);
    expect(rowHoldsAnswer({ state, row })).toBe(true);

    const city = row.fields.find((field) => field.valueText === 'Orhei');
    if (city === undefined) throw new Error('the fixture answers the city');
    const emptied = autosaveReducer(state, { type: AUTOSAVE_EVENT.CHANGED, write: writeFor(city, null) });
    expect(rowHoldsAnswer({ state: emptied, row })).toBe(false);

    const typed = autosaveReducer(state, { type: AUTOSAVE_EVENT.CHANGED, write: writeFor(city, 'Soroca') });
    expect(rowHoldsAnswer({ state: typed, row: site() })).toBe(true);
  });

  it('counts what the company’s record offers, which the step is about to answer with', () => {
    const offered = { valueText: 'Orhei', valueNumeric: null, valueBoolean: null, valueDate: null };
    const row = site({ fields: [siteField({ elementKey: 'CityOfSite', defaultValue: offered })] });
    expect(rowHoldsAnswer({ state, row })).toBe(true);
  });

  it('reads a row under the member chosen in it', () => {
    const row = pollutant({ added: 0, chosen: 'AsbestosMember' });
    const [field] = row.fields;
    if (field === undefined) throw new Error('the fixture asks a question');
    const typed = autosaveReducer(state, {
      type: AUTOSAVE_EVENT.CHANGED,
      write: writeFor({ ...field, dimensionKey: 'AsbestosMember' }, '3'),
    });
    expect(rowHoldsAnswer({ state: typed, row })).toBe(true);
    expect(rowHoldsAnswer({ state: typed, row: { ...row, chosen: 'AlachlorMember' } })).toBe(false);
  });
});
