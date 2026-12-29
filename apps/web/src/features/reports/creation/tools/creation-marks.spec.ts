import { PROBLEM_TYPE } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import { FIELD_PROBLEM } from '@/lib/period-fields';
import { creationMarks } from './creation-marks';
import { CREATION_EVENT, creationReducer, initialCreation, type CreationEvent } from './creation-state';
import { YEAR_STANDING, type OfferedYear } from './offered-years';
import type { CreationChoice } from './report-creation';

const TO_OPEN: OfferedYear = { year: 2026, standing: YEAR_STANDING.TO_OPEN };
const after = (choice: CreationChoice, ...events: readonly CreationEvent[]) =>
  events.reduce(creationReducer, initialCreation(choice));
const pressed: CreationEvent = { type: CREATION_EVENT.INCOMPLETE };
const refused = (type: string): CreationEvent => ({
  type: CREATION_EVENT.REFUSED,
  outcome: { status: API_OUTCOME.Problem, problem: { status: 409, type, title: 'no' } },
});
const both = { entityId: 'e1', year: 2026 };

describe('creationMarks', () => {
  it('marks nothing until the confirm is pressed', () => {
    expect(creationMarks({ state: after({}) })).toEqual({ entityMissing: false });
  });

  it('names the company alone where neither is chosen', () => {
    expect(creationMarks({ state: after({}, pressed) })).toEqual({ entityMissing: true });
  });

  it('names the year once a company is', () => {
    expect(creationMarks({ state: after({ entityId: 'e1' }, pressed) })).toEqual({
      entityMissing: false,
      year: FIELD_PROBLEM.MISSING,
    });
  });

  it('names a year that has gained its report since as one still to choose', () => {
    const chosen = { year: 2026, standing: YEAR_STANDING.REPORTED };
    expect(creationMarks({ state: after(both, pressed), chosen }).year).toBe(FIELD_PROBLEM.MISSING);
  });

  it('names a date left empty, and an end before its start', () => {
    const empty: CreationEvent = { type: CREATION_EVENT.PERIOD_EDITED, patch: { start: '' } };
    const reversed: CreationEvent = { type: CREATION_EVENT.PERIOD_EDITED, patch: { end: '2025-12-31' } };
    expect(creationMarks({ state: after(both, empty, pressed), chosen: TO_OPEN }).start).toBe(FIELD_PROBLEM.MISSING);
    expect(creationMarks({ state: after(both, reversed, pressed), chosen: TO_OPEN }).end).toBe(FIELD_PROBLEM.RANGE);
  });

  it('puts an overlap on both dates, and a held year on the year', () => {
    expect(creationMarks({ state: after(both, refused(PROBLEM_TYPE.PeriodOverlaps)), chosen: TO_OPEN })).toMatchObject({
      start: FIELD_PROBLEM.OVERLAPS,
      end: FIELD_PROBLEM.OVERLAPS,
    });
    const held = after(both, refused(PROBLEM_TYPE.PeriodFiscalYearTaken));
    expect(creationMarks({ state: held, chosen: TO_OPEN }).year).toBe(FIELD_PROBLEM.TAKEN);
  });

  it('drops the mark on a year somebody else has opened, which can now be reported on', () => {
    const held = after(both, refused(PROBLEM_TYPE.PeriodFiscalYearTaken));
    const chosen = { year: 2026, standing: YEAR_STANDING.OPEN };
    expect(creationMarks({ state: held, chosen })).toEqual({ entityMissing: false });
  });
});
