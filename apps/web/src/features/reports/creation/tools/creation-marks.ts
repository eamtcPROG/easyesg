import { FIELD_PROBLEM, fieldProblems, refusedFields, type FieldProblem } from '@/lib/period-fields';
import type { CreationState } from './creation-state';
import { isChoosable, YEAR_STANDING, type OfferedYear } from './offered-years';
import { CREATION_QUESTION, unansweredQuestion } from './unanswered-question';

/** Where S-39 marks what stands between the reader and their report, and why (task 312). */
export interface CreationMarks {
  readonly entityMissing: boolean;
  readonly year?: FieldProblem;
  readonly start?: FieldProblem;
  readonly end?: FieldProblem;
}

/**
 * The marks the form draws: what the last press of *Create the report* found missing, and what the last refusal named —
 * **S-14's own reading of a period's four values** (`period-fields.ts`), with two things only this screen has.
 *
 * - **One question at a time**: a reader who has chosen neither is told of the company alone, as they are sent to it
 *   alone, since which years they can choose is the company's to say.
 * - **A refused year that turns out to be open is no longer a problem.** Somebody else opened it between the page and the
 *   press; the page has read it since, so the same press now creates the report.
 */
export const creationMarks = (input: {
  readonly state: CreationState;
  /** The year chosen, as it stands now. */
  readonly chosen?: OfferedYear;
}): CreationMarks => {
  const { state, chosen } = input;
  const year = chosen !== undefined && isChoosable(chosen) ? chosen.year : undefined;
  const question = state.checked ? unansweredQuestion({ entityId: state.entityId, year }) : null;
  if (question === CREATION_QUESTION.ENTITY) return { entityMissing: true };
  if (question === CREATION_QUESTION.YEAR) return { entityMissing: false, year: FIELD_PROBLEM.MISSING };
  if (chosen?.standing === YEAR_STANDING.OPEN) return { entityMissing: false };

  const problems = fieldProblems({
    value: state.period,
    checked: state.checked,
    refused: state.refusal === null ? [] : refusedFields(state.refusal),
  });
  const on = (field: 'fiscalYear' | 'start' | 'end') => problems.find((mark) => mark.field === field)?.problem;
  return { entityMissing: false, year: on('fiscalYear'), start: on('start'), end: on('end') };
};
