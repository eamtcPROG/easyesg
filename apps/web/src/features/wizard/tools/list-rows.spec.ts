import { DISCLOSURE_KIND, DISCLOSURE_STATE, type DisclosureField } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { siteField } from '@/test/site-fixture';
import { rowKey, type ListRow } from './list-row';
import { blankRow, isLastRow, membersTaken, rowPlaces, withListRows } from './list-rows';
import { INITIAL_LIST_ROWS, LIST_ROW_EVENT, drawnKey, listRowsReducer, type ListRowEvent } from './list-rows-state';
import { STEP_ENTRY, layOutStep, type StepEntry, type StepGroupEntry } from './step-layout';

const SITES = 'IdentifierOfSiteTypedAxis';
const POLLUTANTS = 'TypeOfPollutantAxis';
/** What the company's record offers a site's field. */
const ORHEI = { valueText: 'Orhei', valueNumeric: null, valueBoolean: null, valueDate: null };

const site = (ordinal: number, over: Partial<DisclosureField> = {}): DisclosureField =>
  siteField({ elementKey: 'CityOfSite', ordinal, order: 3, ...over });
const emission = (dimensionKey: string): DisclosureField =>
  siteField({
    elementKey: 'AmountOfEmissionToAir',
    axes: [POLLUTANTS],
    dimensionKey,
    kind: DISCLOSURE_KIND.NUMERIC,
    repeating: false,
  });

/** A step as it was read, and the rows it shows once `events` have happened to it. */
const step = (read: readonly DisclosureField[]) => {
  const entries = layOutStep(read, new Set([POLLUTANTS]));
  const after = (...events: readonly ListRowEvent[]) =>
    withListRows({ entries, read, changes: events.reduce(listRowsReducer, INITIAL_LIST_ROWS) });
  return { entries, after };
};
const rowsOf = (entries: readonly StepEntry[]): readonly ListRow[] =>
  entries.filter((entry) => entry.kind === STEP_ENTRY.GROUP || entry.kind === STEP_ENTRY.CLASSIFICATION);
const ordinals = (entries: readonly StepEntry[]) =>
  entries.flatMap((entry) => (entry.kind === STEP_ENTRY.GROUP ? [entry.ordinal] : []));
const members = (entries: readonly StepEntry[]) =>
  entries.flatMap((entry) => (entry.kind === STEP_ENTRY.CLASSIFICATION ? [entry.dimensionKey] : []));
const added = (axis: string, past = -1): ListRowEvent => ({ type: LIST_ROW_EVENT.ADDED, axis, past });

describe('withListRows — a list with the rows the reader added and removed', () => {
  it('is the step as it was read where nothing was added or removed', () => {
    const { entries, after } = step([site(0), site(1)]);
    expect(after()).toBe(entries);
  });

  it('puts an added row past the highest the read carries, never past the count', () => {
    // Rows 0 and 2 — what the api serves once row 1 was removed. A second row 2 would write over the first.
    const { after } = step([site(0), site(2)]);
    const grown = after(added(SITES, 2), added(SITES, 2));

    expect(ordinals(grown)).toEqual([0, 2, 3, 4]);
    expect(rowsOf(grown).map((row) => row.added)).toEqual([undefined, undefined, 3, 4]);
  });

  it('offers no default on an added row: the record’s sites are already rows above it', () => {
    const { after } = step([site(0, { defaultValue: ORHEI, valueText: 'Orhei' })]);
    const fresh = rowsOf(after(added(SITES, 0)))[1];
    expect(fresh?.fields.map((field) => [field.defaultValue, field.valueText])).toEqual([[null, null]]);
  });

  it('keeps the list in one piece, so the list after it stays where it was', () => {
    const SUBS = 'IdentifierOfSubsidiaryTypedAxis';
    const { after } = step([site(0), siteField({ elementKey: 'NameOfTheSubsidiary', order: 4, axes: [SUBS] })]);
    expect(rowsOf(after(added(SITES, 0))).map((row) => row.axis)).toEqual([SITES, SITES, SUBS]);
  });

  it('adds nothing to a list the step has no row of, since there is no row to copy', () => {
    const { entries, after } = step([siteField({ elementKey: 'Assets', axes: [], repeating: false })]);
    expect(after(added(SITES))).toEqual(entries);
  });

  it('takes one added row away and leaves its neighbours where they are', () => {
    const { after } = step([site(0)]);
    const grown = after(added(SITES, 0), added(SITES, 0));
    const second = rowsOf(grown)[1];

    const left = after(added(SITES, 0), added(SITES, 0), { type: LIST_ROW_EVENT.REMOVED, row: second, read: [] });
    expect(ordinals(left)).toEqual([0, 2]);
  });

  it('does not lay out an added row the read has since served', () => {
    // Its answers were stored, and another row's removal read the step again.
    const { after } = step([site(0), site(1)]);
    expect(ordinals(after(added(SITES, 0)))).toEqual([0, 1]);
  });

  it('takes a served row away until the step is read again, and then says what the read says', () => {
    const read = [site(0), site(1)];
    const { entries, after } = step(read);
    const removal: ListRowEvent = { type: LIST_ROW_EVENT.REMOVED, row: rowsOf(entries)[0], read };
    expect(ordinals(after(removal))).toEqual([1]);

    // A later read that still holds it holds it for a reason: somebody answered it again.
    expect(ordinals(step([site(0), site(1)]).after(removal))).toEqual([0, 1]);
  });

  it('leaves one blank row where the last one was taken away, as the api then serves', () => {
    const read = [site(4, { valueText: 'Orhei' })];
    const { entries, after } = step(read);
    const left = after({ type: LIST_ROW_EVENT.REMOVED, row: rowsOf(entries)[0], read });
    expect(rowsOf(left).map((row) => row.fields.map((field) => [field.ordinal, field.valueText]))).toEqual([[[0, null]]]);
  });
});

describe('withListRows — a list whose rows are named by a member', () => {
  it('adds an unnamed row after the last, holding nothing', () => {
    const { after } = step([emission('AlachlorMember')]);
    const grown = after(added(POLLUTANTS));
    expect(members(grown)).toEqual(['AlachlorMember', '']);
    expect(rowsOf(grown)[1]?.fields.map((field) => [field.dimensionKey, field.valueNumeric])).toEqual([['', null]]);
  });

  it('tells two unnamed rows apart, so removing one leaves the other its choice', () => {
    const { after } = step([emission('AlachlorMember')]);
    const two = [added(POLLUTANTS), added(POLLUTANTS)];
    const rows = rowsOf(after(...two)).slice(1);
    expect(new Set(rows.map(rowKey)).size).toBe(2);

    const chosen: ListRowEvent = { type: LIST_ROW_EVENT.CHOSEN, row: rows[1], member: 'AsbestosMember' };
    const left = after(...two, chosen, { type: LIST_ROW_EVENT.REMOVED, row: rows[0], read: [] });
    expect(rowsOf(left).map((row) => (row.kind === STEP_ENTRY.CLASSIFICATION ? row.chosen : null))).toEqual([
      undefined,
      'AsbestosMember',
    ]);
  });

  it('counts a member chosen here as taken, so no second row is offered it', () => {
    const { after } = step([emission('AlachlorMember')]);
    const row = rowsOf(after(added(POLLUTANTS)))[1];
    const laid = after(added(POLLUTANTS), { type: LIST_ROW_EVENT.CHOSEN, row, member: 'AsbestosMember' });
    expect([...membersTaken({ entries: laid, axis: POLLUTANTS })]).toEqual(['AlachlorMember', 'AsbestosMember']);
  });

  it('does not lay out an added row whose member the read has since served', () => {
    const before = step([emission('AlachlorMember')]);
    const row = rowsOf(before.after(added(POLLUTANTS)))[1];
    const events = [added(POLLUTANTS), { type: LIST_ROW_EVENT.CHOSEN, row, member: 'AsbestosMember' } as const];

    const reread = step([emission('AlachlorMember'), emission('AsbestosMember')]);
    expect(members(reread.after(...events))).toEqual(['AlachlorMember', 'AsbestosMember']);

    // Removed then, it goes whole: the row it was added as does not come back unnamed.
    const served = rowsOf(reread.entries)[1];
    const after = step([emission('AlachlorMember')]).after(...events, {
      type: LIST_ROW_EVENT.REMOVED,
      row: served,
      read: [],
    });
    expect(members(after)).toEqual(['AlachlorMember']);
  });
});

describe('membersTaken', () => {
  it('is every member a row reports, a row naming none adding nothing', () => {
    const { entries } = step([emission('AlachlorMember'), emission('AsbestosMember'), emission('')]);
    expect([...membersTaken({ entries, axis: POLLUTANTS })]).toEqual(['AlachlorMember', 'AsbestosMember']);
  });
});

describe('isLastRow', () => {
  it('is one row of each list, so a list offers to add once', () => {
    const { entries } = step([site(0), site(1), emission('AlachlorMember'), emission('AsbestosMember')]);
    const last = rowsOf(entries).filter((row) => isLastRow({ entries, row }));
    expect(last.map(rowKey)).toEqual([`${POLLUTANTS} AsbestosMember`, `${SITES} 1`]);
  });
});

describe('rowPlaces', () => {
  it('counts a list’s rows as they stand, whatever ordinals they are stored at', () => {
    const { entries } = step([site(1), site(4), emission('AlachlorMember')]);
    expect([...rowPlaces(entries)]).toEqual([
      [`${POLLUTANTS} AlachlorMember`, { position: 1, of: 1 }],
      [`${SITES} 1`, { position: 1, of: 2 }],
      [`${SITES} 4`, { position: 2, of: 2 }],
    ]);
  });
});

describe('blankRow', () => {
  const orhei = (): StepGroupEntry => {
    const [entry] = layOutStep([
      site(0, { valueText: 'Orhei', defaultValue: ORHEI, dimensionLabel: 'Orhei', fromRecord: true, state: DISCLOSURE_STATE.OK }),
    ]);
    return entry as StepGroupEntry;
  };

  it('asks the list’s questions at the new ordinal, holding nothing of the row it copies', () => {
    expect(blankRow(orhei(), 1)).toMatchObject({
      kind: STEP_ENTRY.GROUP,
      ordinal: 1,
      fields: [
        {
          ordinal: 1,
          valueText: null,
          defaultValue: null,
          dimensionLabel: null,
          fromRecord: false,
          state: DISCLOSURE_STATE.MISSING,
        },
      ],
    });
  });
});

describe('drawnKey — which row on screen is which', () => {
  const read = [site(0, { valueText: 'Orhei' })];
  const { entries } = step(read);
  const [row] = rowsOf(entries);
  if (row === undefined) throw new Error('the step has a site');
  const removed = listRowsReducer(INITIAL_LIST_ROWS, { type: LIST_ROW_EVENT.REMOVED, row, read });

  it('is the row’s own until it is removed', () => {
    expect(drawnKey({ row, changes: INITIAL_LIST_ROWS })).toBe(rowKey(row));
  });

  it('tells the blank row in its place from it, and still does once the step is read again', () => {
    // Drawn as the same row, the blank one would keep what was typed in it and never sent.
    const [blank] = rowsOf(withListRows({ entries, read, changes: removed }));
    const [reread] = rowsOf(step([site(0)]).entries);
    if (blank === undefined || reread === undefined) throw new Error('a list always shows a row');
    expect(rowKey(blank)).toBe(rowKey(row));
    expect(drawnKey({ row: blank, changes: removed })).not.toBe(drawnKey({ row, changes: INITIAL_LIST_ROWS }));
    expect(drawnKey({ row: reread, changes: removed })).toBe(drawnKey({ row: blank, changes: removed }));
  });
});

describe('the row being asked about', () => {
  const read = [site(0), site(1)];
  const [first, second] = rowsOf(step(read).entries);
  if (first === undefined || second === undefined) throw new Error('the step has two sites');
  const name = { text: 'Amplasament 1', lang: null };
  const asked = listRowsReducer(INITIAL_LIST_ROWS, { type: LIST_ROW_EVENT.ASKED, row: first, name });

  it('is held by the name it was asked under, until it is kept', () => {
    expect(asked.asked).toEqual({ row: first, name });
    expect(listRowsReducer(asked, { type: LIST_ROW_EVENT.KEPT }).asked).toBeNull();
  });

  it('goes with the row once it is removed', () => {
    expect(listRowsReducer(asked, { type: LIST_ROW_EVENT.REMOVED, row: first, read }).asked).toBeNull();
  });
});
