import type { CreationChoice } from './report-creation';

/** S-39's two questions a reader may leave open; the scope has a default, so it never is (FR-177). */
export const CREATION_QUESTION = { ENTITY: 'entity', YEAR: 'year' } as const;

export type CreationQuestion = (typeof CREATION_QUESTION)[keyof typeof CREATION_QUESTION];

/**
 * The first question *Create the report* cannot go without, or `null` where both are answered (task 288; UX-111).
 *
 * **The first and never both**: which years can take a report is the company's to say, so a reader who has chosen
 * neither is sent to the company, and to the year only once its answers are the right ones.
 */
export const unansweredQuestion = ({ entityId, year }: CreationChoice): CreationQuestion | null => {
  if (entityId === undefined) return CREATION_QUESTION.ENTITY;
  return year === undefined ? CREATION_QUESTION.YEAR : null;
};
