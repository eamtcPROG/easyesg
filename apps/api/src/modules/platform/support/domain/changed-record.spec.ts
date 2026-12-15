import { CHANGED_RECORD, CHANGE_ACTION } from '../models/member-export.model';
import { CHANGED_RECORDS, changeActionOf, changedRecordOf } from './changed-record';

describe('the kind of thing a change was made to (task 198)', () => {
  it('reads a captured table as what a person would call it', () => {
    expect(changedRecordOf('core.report_disclosure_value')).toBe(CHANGED_RECORD.REPORT_ANSWER);
    expect(changedRecordOf('core.calc_source')).toBe(CHANGED_RECORD.CALCULATOR_LINE);
  });

  it('reads a table the trail keeps and nothing captures any more as a record, never by its name', () => {
    expect(changedRecordOf('core.withdrawn')).toBe(CHANGED_RECORD.OTHER);
  });

  it('gives every kind but that one a table of its own', () => {
    const { OTHER, ...named } = CHANGED_RECORD;
    expect(new Set(Object.values(CHANGED_RECORDS))).toEqual(new Set(Object.values(named)));
    expect(Object.values(CHANGED_RECORDS)).not.toContain(OTHER);
  });

  it('reads the three statements a capture records', () => {
    expect(['INSERT', 'UPDATE', 'DELETE'].map(changeActionOf)).toEqual([
      CHANGE_ACTION.ADDED,
      CHANGE_ACTION.CHANGED,
      CHANGE_ACTION.REMOVED,
    ]);
  });
});
