import { PROBLEM_TYPE } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import { NO_DETAILS } from './company-details';
import { choiceOf, CREATION_EVENT, creationReducer, initialCreation, type CreationEvent } from './creation-state';

const refused = (type: string): ApiOutcome<unknown> => ({
  status: API_OUTCOME.Problem,
  problem: { status: 409, type, title: 'no' },
});
const after = (...events: readonly CreationEvent[]) =>
  events.reduce(creationReducer, initialCreation({ entityId: 'e1', year: 2026 }));
const typed: CreationEvent = {
  type: CREATION_EVENT.PERIOD_EDITED,
  patch: { start: '2026-04-01', end: '2027-03-31', due: '2027-06-30' },
};

describe('S-39’s form (task 312)', () => {
  it('opens on the calendar year of the year the address named, with no due date', () => {
    expect(initialCreation({ entityId: 'e1', year: 2026 }).period).toEqual({
      fiscalYear: '2026',
      start: '2026-01-01',
      end: '2026-12-31',
      due: '',
    });
    expect(initialCreation({}).period.start).toBe('');
  });

  it('holds the two choices the address carries', () => {
    expect(choiceOf(initialCreation({ entityId: 'e1', year: 2026 }))).toEqual({ entityId: 'e1', year: 2026 });
    expect(choiceOf(initialCreation({}))).toEqual({ entityId: undefined, year: undefined });
  });

  it('starts another year afresh: its own dates, no due date, the fields folded and the last answer forgotten', () => {
    const state = after(
      { type: CREATION_EVENT.DATES_REQUESTED },
      typed,
      { type: CREATION_EVENT.REFUSED, outcome: refused(PROBLEM_TYPE.PeriodOverlaps) },
      { type: CREATION_EVENT.YEAR_CHOSEN, year: 2025 },
    );
    expect(state).toEqual(initialCreation({ entityId: 'e1', year: 2025 }));
  });

  it('keeps what was typed when another company takes the same year', () => {
    const state = after({ type: CREATION_EVENT.DATES_REQUESTED }, typed, {
      type: CREATION_EVENT.ENTITY_CHOSEN,
      choice: { entityId: 'e2', year: 2026 },
    });
    expect(state).toMatchObject({ entityId: 'e2', changingDates: true, period: { start: '2026-04-01', due: '2027-06-30' } });
  });

  it('drops the year and its dates when the company cannot take it', () => {
    const state = after(typed, { type: CREATION_EVENT.ENTITY_CHOSEN, choice: { entityId: 'e2' } });
    expect(state).toEqual(initialCreation({ entityId: 'e2' }));
  });

  it('forgets a missing answer at the next choice, of either kind', () => {
    const incomplete: CreationEvent = { type: CREATION_EVENT.INCOMPLETE };
    expect(after(incomplete).checked).toBe(true);
    expect(after(incomplete, { type: CREATION_EVENT.YEAR_CHOSEN, year: 2025 }).checked).toBe(false);
    expect(
      after(incomplete, { type: CREATION_EVENT.ENTITY_CHOSEN, choice: { entityId: 'e2', year: 2026 } }).checked,
    ).toBe(false);
  });

  it('opens the dates for a refusal about them, and for no other', () => {
    const answered = (type: string) => after({ type: CREATION_EVENT.REFUSED, outcome: refused(type) });
    expect(answered(PROBLEM_TYPE.PeriodOverlaps).changingDates).toBe(true);
    expect(answered(PROBLEM_TYPE.PeriodFiscalYearTaken).changingDates).toBe(false);
    expect(answered(PROBLEM_TYPE.InsufficientRole).changingDates).toBe(false);
  });

  it('puts the last answer down when it is asked again', () => {
    const state = after(
      { type: CREATION_EVENT.REFUSED, outcome: refused(PROBLEM_TYPE.PeriodOverlaps) },
      { type: CREATION_EVENT.SUBMITTED },
    );
    expect(state.refusal).toBeNull();
    // The dates it opened stay open: closing them would hide what the reader may be about to correct.
    expect(state.changingDates).toBe(true);
  });

  // The details are the company's (task 314): a year says nothing about them, and another company has its own.
  it('keeps the company’s details through a change of year, and drops them with the company', () => {
    const given: CreationEvent = { type: CREATION_EVENT.DETAILS_EDITED, patch: { idno: '1003600158022' } };
    const kept = { ...NO_DETAILS, idno: '1003600158022' };

    expect(after(given).details).toEqual(kept);
    expect(after(given, { type: CREATION_EVENT.YEAR_CHOSEN, year: 2025 }).details).toEqual(kept);
    expect(
      after(given, { type: CREATION_EVENT.ENTITY_CHOSEN, choice: { entityId: 'e2', year: 2026 } }).details,
    ).toEqual(NO_DETAILS);
  });
});
