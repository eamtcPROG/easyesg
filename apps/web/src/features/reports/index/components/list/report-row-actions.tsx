'use client';

import type { AccountMembership } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT, RowActions } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { reportOpeningRoute } from '@/lib/routes';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';
import type { ReportRow } from '../../tools/reports';
import { ReportRowMenu } from './report-row-menu';

/**
 * What a row of S-06 ends in (task 288; `design_spec.md` S-06) — *Open*, to the report at its step (task 275.4), and the
 * ⋯ beside it.
 *
 * **The word is one and the name is whole**: a list of ten links called *Open* tells a screen reader's reader nothing,
 * so each says whose report and which year, beginning with the word that is drawn (WCAG 2.5.3).
 *
 * The year is passed as a string: ICU formats a number argument with grouping, which makes 2026 *2 026*
 * (`i18n/formats.ts`).
 */
export function ReportRowActions({
  row,
  membership,
}: {
  readonly row: ReportRow;
  readonly membership: AccountMembership | null;
}) {
  const t = useTranslations(REPORTS_MESSAGES);

  return (
    <RowActions menu={<ReportRowMenu row={row} membership={membership} />}>
      <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
        <Link
          href={reportOpeningRoute({ reportId: row.id, module: row.resumeModule })}
          aria-label={t('rowOpenNamed', { entity: row.entityName, year: String(row.fiscalYear) })}
        >
          {t('rowOpen')}
        </Link>
      </Button>
    </RowActions>
  );
}
