'use client';

import type { AccountMembership } from '@easyesg/contracts';
import { Button, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { administersMonitor } from '@/lib/membership';
import { ROSTER_FILTER_ANY, ROSTER_STATE_FILTERS, type RosterView } from '@/lib/relationship-roster';
import { ROUTES } from '@/lib/routes';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';
import styles from '../shared/monitor-roster.module.css';

/**
 * S-44's filter row (§4.6; `design_spec.md` S-44): the state facet, and at the row's end *add a client* — the
 * Administrator's alone (`architecture.md` §12.5.6's task-245 row (7)), so an officer's row ends with the facet.
 */
export function MonitorRosterToolbar({
  view,
  membership,
  onViewChangeAction,
}: {
  readonly view: RosterView;
  readonly membership: AccountMembership | null;
  readonly onViewChangeAction: (next: Partial<RosterView>) => void;
}) {
  const t = useTranslations(MONITOR_ROSTER_MESSAGES);

  return (
    <div className={styles.toolbar}>
      <div className={styles.filters}>
        <Select
          label={t('filter.state')}
          value={view.state}
          onValueChange={(next) => onViewChangeAction({ state: next as RosterView['state'] })}
          options={ROSTER_STATE_FILTERS.map((option) => ({
            value: option,
            label: option === ROSTER_FILTER_ANY ? t('filter.any') : t(`state.${option}`),
          }))}
        />
      </div>
      {administersMonitor(membership) ? (
        <div className={styles.toolbarEnd}>
          <Button asChild className={styles.toolbarButton}>
            <Link href={ROUTES.MONITOR_CLIENT_ADD}>{t('add')}</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
