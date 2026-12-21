import { CREATION_QUESTION, type CreationQuestion } from '../../tools/unanswered-question';

/**
 * Each question's place on the page — its section's id, which its heading's id is built from (`RecordSection`) and which
 * *Create the report* takes the reader to when the question is unanswered. Declared once, since three files agree on it.
 */
export const QUESTION_ID: Readonly<Record<CreationQuestion, string>> = {
  [CREATION_QUESTION.ENTITY]: 'report-entity',
  [CREATION_QUESTION.PERIOD]: 'report-period',
};

/** The id `RecordSection` gives a section's heading, which names the question's answers. */
export const headingOf = (sectionId: string): string => `${sectionId}-heading`;
