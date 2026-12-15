import type { MigrationReview, Report } from '@easyesg/contracts';
import { createFormatter } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { formats } from '@/i18n/formats';
import { migrationWords } from './migration-words';

/** What S-49 names the move by, worded in the reader's language from what was read. */
describe('migrationWords', () => {
  it('words the year as a year and the move as its day, in the zone the app is configured in', () => {
    const words = migrationWords({
      report: { subject: { entityName: 'Brutăria Lina SRL', fiscalYear: 2026 } } as Report,
      // 23:30 UTC on 2 December is the 3rd in Chișinău.
      review: { from: '2026-05-01', to: '2027-01-01', migratedAt: Date.UTC(2026, 11, 2, 23, 30), fields: [] } satisfies MigrationReview,
      format: createFormatter({ locale: 'ro', formats, timeZone: 'Europe/Chisinau' }),
    });

    expect(words).toEqual({
      entityName: 'Brutăria Lina SRL',
      fiscalYear: '2026',
      from: '2026-05-01',
      to: '2027-01-01',
      date: '3 decembrie 2026',
    });
  });
});
