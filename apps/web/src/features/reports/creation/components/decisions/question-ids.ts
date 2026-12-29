import { reportingPeriodFieldIds } from '@easyesg/ui';
import { CREATION_QUESTION, type CreationQuestion } from '../../tools/unanswered-question';

/**
 * Each question's place on the page — its section's id, which its heading's id is built from (`RecordSection`) and which
 * *Create the report* takes the reader to when the question is unanswered. Declared once, since several files agree on it.
 */
export const QUESTION_ID: Readonly<Record<CreationQuestion, string>> = {
  [CREATION_QUESTION.ENTITY]: 'report-entity',
  [CREATION_QUESTION.YEAR]: 'report-year',
};

/** The IDNO's field among the company's details (task 314): the one a mistyped number takes the reader to. */
export const COMPANY_IDNO_ID = 'report-company-idno';

/** The id `RecordSection` gives a section's heading, which names the question's answers. */
export const headingOf = (sectionId: string): string => `${sectionId}-heading`;

/** The date fields' ids — S-14's own naming of the four values, under this screen's prefix. */
export const DATE_ID = reportingPeriodFieldIds('report-period');
