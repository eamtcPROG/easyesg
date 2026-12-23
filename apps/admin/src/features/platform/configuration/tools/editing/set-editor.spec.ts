import { RULE_FAMILY, type RuleFamilySet } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { SET_EVENT, admitsReading, isUnsaved, openSet, readSent, setEditorReducer, type SetEvent, type WorkingSet } from './set-editor';

type Working = WorkingSet<string, { readonly label: string }>;

const reading = (input: { readonly revisions?: readonly number[]; readonly draftedAt?: number } = {}): RuleFamilySet => ({
  family: RULE_FAMILY.FACTOR_SET,
  scope: 'md',
  nextRevision: 9,
  revisions: (input.revisions ?? [1]).map((revision) => ({
    revision,
    validFrom: null,
    validTo: null,
    publishedAt: 1,
    revertsTo: null,
    payload: {},
  })),
  draft:
    input.draftedAt === undefined
      ? null
      : { id: 'draft', validFrom: null, validTo: null, draftedAt: input.draftedAt, draftedBy: null, payload: {} },
});

const opened: Working = { header: { label: '2026.1' }, items: [{ id: 'gas', value: '0,2' }, { id: 'coal', value: '0,3' }] };
const first = reading();
const start = openSet({ reading: first, opened });
const after = (...events: SetEvent<string, { readonly label: string }>[]) => events.reduce(setEditorReducer, start);

describe('the set editor', () => {
  it('has nothing unsaved as it opens, and nothing once a change is typed back', () => {
    expect(isUnsaved(start)).toBe(false);
    const changed = after({ type: SET_EVENT.ROW_CHANGED, item: { id: 'gas', value: '0,25' } });
    expect(isUnsaved(changed)).toBe(true);
    expect(isUnsaved(setEditorReducer(changed, { type: SET_EVENT.ROW_CHANGED, item: { id: 'gas', value: '0,2' } }))).toBe(false);
  });

  it('takes a row out, and puts it back once under the name it had', () => {
    const removed = after({ type: SET_EVENT.ROW_REMOVED, id: 'gas' });
    expect(removed.working?.items).toEqual([{ id: 'coal', value: '0,3' }]);
    const back = { type: SET_EVENT.ROW_ADDED, item: { id: 'gas', value: '0,2' } } as const;
    expect(setEditorReducer(setEditorReducer(removed, back), back).working?.items.map((item) => item.id)).toEqual(['coal', 'gas']);
  });

  it('counts a revision started here as unsaved until it is saved', () => {
    const none = openSet<string, { readonly label: string }>({ reading: first, opened: null });
    expect(isUnsaved(none)).toBe(false);
    const started = setEditorReducer(none, { type: SET_EVENT.STARTED, working: opened });
    expect(isUnsaved(started)).toBe(true);
    const saved = setEditorReducer(started, { type: SET_EVENT.SAVED, saved: opened, draftedAt: 7 });
    expect(isUnsaved(saved)).toBe(false);
    expect(saved.read).toEqual({ revisions: [1], draftedAt: 7 });
    expect(setEditorReducer(started, { type: SET_EVENT.UNDONE }).working).toBeNull();
  });

  it('keeps what was typed while a save was on its way', () => {
    const typed = after(
      { type: SET_EVENT.HEADER_CHANGED, header: { label: '2027.1' } },
      { type: SET_EVENT.SAVED, saved: opened, draftedAt: 7 },
    );
    expect(typed.working?.header.label).toBe('2027.1');
    expect(isUnsaved(typed)).toBe(true);
  });

  it('takes in a later reading only while nothing is unsaved', () => {
    const later = reading({ revisions: [2] });
    const dirty = after({ type: SET_EVENT.ROW_REMOVED, id: 'gas' });
    expect(admitsReading(start, first)).toBe(false);
    expect(admitsReading(start, later)).toBe(true);
    expect(admitsReading(dirty, later)).toBe(false);
    expect(setEditorReducer(start, { type: SET_EVENT.READ, reading: later, opened: null }).working).toBeNull();
  });

  it('sends the reading the work was edited from, whatever has been read since', () => {
    // What the hook does with a reading that arrives: offers it, and lets it in only where the editor admits it.
    const arrives = (state: typeof start, set: RuleFamilySet) =>
      admitsReading(state, set) ? setEditorReducer(state, { type: SET_EVENT.READ, reading: set, opened }) : state;
    const colleagues = reading({ revisions: [2], draftedAt: 5 });
    const dirty = arrives(after({ type: SET_EVENT.ROW_REMOVED, id: 'gas' }), colleagues);
    expect(readSent(dirty)).toEqual({ revisions: [1], draftedAt: null });
    expect(readSent(arrives(setEditorReducer(dirty, { type: SET_EVENT.UNDONE }), colleagues))).toEqual({ revisions: [2], draftedAt: 5 });
  });

  it('keeps the work and its rows’ names when the reading is of what was just saved', () => {
    const saved = after({ type: SET_EVENT.ROW_REMOVED, id: 'gas' });
    const kept = setEditorReducer(saved, { type: SET_EVENT.SAVED, saved: saved.working!, draftedAt: 7 });
    const again = reading({ draftedAt: 7 });
    expect(admitsReading(kept, again)).toBe(true);
    const next = setEditorReducer(kept, { type: SET_EVENT.READ, reading: again, opened: null });
    expect(next.working).toBe(kept.working);
    expect(next.reading).toBe(again);
  });

  it('has nothing unsaved after an act that changed what is in force, and takes whatever is read next', () => {
    const settled = after({ type: SET_EVENT.ROW_REMOVED, id: 'gas' }, { type: SET_EVENT.SETTLED });
    expect(isUnsaved(settled)).toBe(false);
    expect(settled.working?.items).toHaveLength(1);
    const typedMeanwhile = setEditorReducer(settled, { type: SET_EVENT.ROW_REMOVED, id: 'coal' });
    expect(admitsReading(typedMeanwhile, reading({ revisions: [1] }))).toBe(true);
  });
});
