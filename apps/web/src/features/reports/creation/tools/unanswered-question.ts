import type { CreationChoice } from './report-creation';

/** S-39's two questions a reader may leave open; the scope has a default, so it never is (FR-177). */
export const CREATION_QUESTION = { ENTITY: 'entity', PERIOD: 'period' } as const;

export type CreationQuestion = (typeof CREATION_QUESTION)[keyof typeof CREATION_QUESTION];

/**
 * The first question *Create the report* cannot go without, or `null` where both are answered (task 288; UX-111).
 *
 * **The first and never both**: the period waits on the entity, so naming the period to a reader who has chosen no
 * entity would send them to a place that offers nothing.
 */
export const unansweredQuestion = ({ entityId, periodId }: CreationChoice): CreationQuestion | null => {
  if (entityId === undefined) return CREATION_QUESTION.ENTITY;
  return periodId === undefined ? CREATION_QUESTION.PERIOD : null;
};
