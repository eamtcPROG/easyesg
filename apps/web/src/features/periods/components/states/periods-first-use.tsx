'use client';

import type { ReportingEntity } from '@easyesg/contracts';
import { Button, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { PeriodsFrom } from '@/lib/periods-from';
import { newPeriodRoute } from '@/lib/routes';
import { takesNewPeriod } from '../../tools/periods';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * S-14 before any period (§8.1's *empty — first use*). §4.6: an Index "always has an empty state that teaches", and
 * teaching here means saying what a period IS — the year a report is prepared for — because a reader who has just created
 * an entity has no reason to know that yet. **No step for an archived entity**: there is no first period to open, and the
 * notice above the list says why.
 */
export function PeriodsFirstUse({
  entity,
  from,
}: {
  readonly entity: Pick<ReportingEntity, 'id' | 'status'>;
  /** Where the reader came from, carried on so the create form's way back still knows (`periods-from.ts`). */
  readonly from: PeriodsFrom | null;
}) {
  const t = useTranslations(`${PERIODS_MESSAGES}.empty.firstUse`);
  return (
    <EmptyState
      title={t('title')}
      action={
        takesNewPeriod(entity) ? (
          <Button asChild>
            <Link href={newPeriodRoute(entity.id, from)}>{t('action')}</Link>
          </Button>
        ) : null
      }
    >
      {t('body')}
    </EmptyState>
  );
}
