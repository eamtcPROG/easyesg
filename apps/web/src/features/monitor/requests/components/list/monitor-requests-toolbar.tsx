'use client';

import { Button, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ANSWER_FILTERS, REQUEST_PANEL, type AnswerFilter, type RequestsView } from '../../tools/report-requests';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';
import styles from '../shared/monitor-requests.module.css';
import { useRequestPanel } from '../shared/use-request-panel';

/**
 * S-46's filter row (§4.6; `design_spec.md` §5.1's S-46 row): the answer facet, and at the row's end *ask for a report*
 * — every member's, an officer's within their assigned clients. Not offered while no client's access is granted, since
 * the ask would name nobody; the empty state says what to do instead.
 */
export function MonitorRequestsToolbar({
  view,
  askable,
  onViewChangeAction,
}: {
  readonly view: RequestsView;
  readonly askable: boolean;
  readonly onViewChangeAction: (next: Partial<RequestsView>) => void;
}) {
  const t = useTranslations(MONITOR_REQUESTS_MESSAGES);
  const { openPanel } = useRequestPanel();

  return (
    <div className={styles.toolbar}>
      <div className={styles.filters}>
        <Select
          label={t('filter.answer')}
          value={view.answer}
          onValueChange={(next) => onViewChangeAction({ answer: next as AnswerFilter })}
          options={ANSWER_FILTERS.map((option) => ({ value: option, label: t(`filter.${option}`) }))}
        />
      </div>
      {askable ? (
        <div className={styles.toolbarEnd}>
          <Button type="button" className={styles.toolbarButton} onClick={() => openPanel({ panel: REQUEST_PANEL.ASK })}>
            {t('ask')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
