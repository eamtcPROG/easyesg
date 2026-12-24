'use client';

import type { AccountMembership } from '@easyesg/contracts';
import { Button, ListToolbar, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { administersMonitor } from '@/lib/membership';
import { ROSTER_FILTER_ANY, ROSTER_STATE_FILTERS, type RosterView } from '@/lib/relationship-roster';
import { ROUTES } from '@/lib/routes';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';

/**
 * S-44's toolbar (§4.6; `design_spec.md` S-44): the search, the state facet, and at the row's end *add a client* — the
 * Administrator's alone (`architecture.md` §12.5.6's task-245 row (7)), so an officer's row ends with the facet.
 */
export function MonitorRosterToolbar({
  search,
  view,
  membership,
  onViewChangeAction,
}: {
  readonly search: ReactNode;
  readonly view: RosterView;
  readonly membership: AccountMembership | null;
  readonly onViewChangeAction: (next: Partial<RosterView>) => void;
}) {
  const t = useTranslations(MONITOR_ROSTER_MESSAGES);

  return (
    <ListToolbar
      search={search}
      filters={
        <Select
          label={t('filter.state')}
          value={view.state}
          onValueChange={(next) => onViewChangeAction({ state: next as RosterView['state'] })}
          options={ROSTER_STATE_FILTERS.map((option) => ({
            value: option,
            label: option === ROSTER_FILTER_ANY ? t('filter.any') : t(`state.${option}`),
          }))}
        />
      }
      action={
        administersMonitor(membership) ? (
          <Button asChild>
            <Link href={ROUTES.MONITOR_CLIENT_ADD}>{t('add')}</Link>
          </Button>
        ) : undefined
      }
    />
  );
}
