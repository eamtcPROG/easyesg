'use client';

import { Button, ListToolbar, Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ANSWER_FILTERS, REQUEST_PANEL, type AnswerFilter, type RequestsView } from '../../tools/report-requests';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';
import { useRequestPanel } from '../shared/use-request-panel';

/**
 * S-46's toolbar (§4.6; `design_spec.md` §5.1's S-46 row): the search, the answer facet, and at the row's end *ask for a report*
 * — every member's, an officer's within their assigned clients. Not offered while no client's access is granted, since
 * the ask would name nobody; the empty state says what to do instead.
 */
export function MonitorRequestsToolbar({
  search,
  view,
  askable,
  onViewChangeAction,
}: {
  readonly search: ReactNode;
  readonly view: RequestsView;
  readonly askable: boolean;
  readonly onViewChangeAction: (next: Partial<RequestsView>) => void;
}) {
  const t = useTranslations(MONITOR_REQUESTS_MESSAGES);
  const { openPanel } = useRequestPanel();

  return (
    <ListToolbar
      search={search}
      filters={
        <Select
          label={t('filter.answer')}
          value={view.answer}
          onValueChange={(next) => onViewChangeAction({ answer: next as AnswerFilter })}
          options={ANSWER_FILTERS.map((option) => ({ value: option, label: t(`filter.${option}`) }))}
        />
      }
      action={
        askable ? (
          <Button type="button" onClick={() => openPanel({ panel: REQUEST_PANEL.ASK })}>
            {t('ask')}
          </Button>
        ) : undefined
      }
    />
  );
}
