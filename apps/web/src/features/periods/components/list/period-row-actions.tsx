'use client';

import { Button, BUTTON_VARIANT, RowActions } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { PeriodsFrom } from '@/lib/periods-from';
import { periodRoute } from '@/lib/routes';
import type { PeriodRow } from '../../tools/periods';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * What a row of S-14 ends in (task 288; `design_spec.md` S-14) — *View*, to the period's record, named for its year.
 * **Never *Open***, which is what a period is until it is locked. No ⋯ beside it: a period's other acts are its record's,
 * where what they cost is said.
 *
 * It keeps the list's origin, so the record leads back where the reader came from.
 */
export function PeriodRowActions({
  entityId,
  row,
  from,
}: {
  readonly entityId: string;
  readonly row: PeriodRow;
  readonly from: PeriodsFrom | null;
}) {
  const t = useTranslations(`${PERIODS_MESSAGES}.rowActions`);

  return (
    <RowActions>
      <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
        <Link
          href={periodRoute({ entityId, periodId: row.id, from })}
          // A year as a string, never a number ICU would group ("2 026").
          aria-label={t('viewNamed', { year: String(row.fiscalYear) })}
        >
          {t('view')}
        </Link>
      </Button>
    </RowActions>
  );
}
