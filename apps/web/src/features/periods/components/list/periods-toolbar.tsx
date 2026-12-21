'use client';

import type { ReportingEntity } from '@easyesg/contracts';
import { Button, ListToolbar, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { PeriodsFrom } from '@/lib/periods-from';
import { newPeriodRoute } from '@/lib/routes';
import { PERIOD_STANDING_FILTERS, takesNewPeriod, type PeriodView } from '../../tools/periods';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * S-14's toolbar (§4.6; task 288): the standing facet, and *open a period* at the row's end, on S-13's arrangement
 * (project owner, 30 Sep 2026). The action sits with the list it adds to, and only once the list has been read: a
 * refused or failed read draws neither.
 *
 * **A link, not a button**: the create form is an address of its own (UX-4), so the action is a navigation. **Absent
 * for an archived entity** (FR-20; task 187), which takes no new period; the section says why above the list.
 */
export function PeriodsToolbar({
  entity,
  from,
  standing,
  onStandingChangeAction,
}: {
  readonly entity: Pick<ReportingEntity, 'id' | 'status'>;
  /** Where the reader came from, carried on so the create form's way back still knows (`periods-from.ts`). */
  readonly from: PeriodsFrom | null;
  readonly standing: PeriodView['standing'];
  readonly onStandingChangeAction: (standing: PeriodView['standing']) => void;
}) {
  const t = useTranslations(PERIODS_MESSAGES);

  return (
    <ListToolbar
      filters={
        <Select
          label={t('filter.standing')}
          value={standing}
          onValueChange={(next) => onStandingChangeAction(next as PeriodView['standing'])}
          options={PERIOD_STANDING_FILTERS.map((option) => ({
            value: option,
            label: t(`filter.options.${option}`),
          }))}
        />
      }
      action={
        takesNewPeriod(entity) ? (
          <Button asChild>
            <Link href={newPeriodRoute(entity.id, from)}>{t('open')}</Link>
          </Button>
        ) : null
      }
    />
  );
}
