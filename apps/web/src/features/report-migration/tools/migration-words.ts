import type { MigrationReview, Report } from '@easyesg/contracts';
import type { useFormatter } from 'next-intl';

type Formatter = ReturnType<typeof useFormatter>;

/** What S-49's sentences name — the report, the two versions and the day it was moved. */
export type MigrationWords = {
  readonly entityName: string;
  readonly fiscalYear: string;
  readonly from: string;
  readonly to: string;
  readonly date: string;
};

/**
 * The words the review, its dialogue and the decision's outcome all name the move by, from the report and its review as
 * they were read — computed once, so the three cannot name it differently. **The fiscal year is worded as a date**: a
 * year is one, and a number argument would be grouped, *2 026* (`i18n/formats.ts`).
 */
export const migrationWords = (input: {
  readonly report: Report;
  readonly review: MigrationReview;
  readonly format: Formatter;
}): MigrationWords => {
  const { subject } = input.report;
  return {
    entityName: subject.entityName,
    fiscalYear: input.format.dateTime(new Date(Date.UTC(subject.fiscalYear, 0, 1)), 'year'),
    from: input.review.from,
    to: input.review.to,
    date: input.format.dateTime(new Date(input.review.migratedAt), 'long'),
  };
};
