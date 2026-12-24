'use client';

import { Button, ListToolbar, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { ROSTER_STATE_FILTERS, ROSTER_FILTER_ANY, type RosterView } from '@/lib/relationship-roster';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';
import styles from '../shared/roster.module.css';

/**
 * S-40's toolbar (§4.6; `design_spec.md` S-40): the search, the state facet, and at the row's end the client counter and
 * *request access*, S-06's convention — the action stands with the list it adds to.
 *
 * **The counter arrives drawn** — `ClientCounter` is a Server Component the section renders, handed here as a node
 * this component places and never introspects, so nothing slots across the boundary. **At the quota the action stays**
 * (S-40): S-41 is where its refusal is said, in the api's words.
 */
export function RosterToolbar({
  search,
  view,
  counter,
  onViewChangeAction,
}: {
  readonly search: ReactNode;
  readonly view: RosterView;
  readonly counter: ReactNode;
  readonly onViewChangeAction: (next: Partial<RosterView>) => void;
}) {
  const t = useTranslations(ROSTER_MESSAGES);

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
        <div className={styles.toolbarEnd}>
          {counter}
          <Button asChild>
            <Link href={ROUTES.CLIENT_REQUEST}>{t('request')}</Link>
          </Button>
        </div>
      }
    />
  );
}
