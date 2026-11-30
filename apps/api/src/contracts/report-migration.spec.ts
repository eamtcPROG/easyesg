import { RESTORE_ANSWER, restoreAnswerOf } from './report-migration';

describe('restoreAnswerOf', () => {
  it('answers each of the function’s four words as itself', () => {
    expect(['restored', 'not_found', 'not_restorable', 'locked'].map(restoreAnswerOf)).toEqual(Object.values(RESTORE_ANSWER));
  });

  it.each([['reverted'], [''], [null], [undefined], [1]])('throws on %p, a word the function does not answer', (value) => {
    expect(() => restoreAnswerOf(value)).toThrow(`core.restore_report_migration answered ${String(value)}.`);
  });
});
