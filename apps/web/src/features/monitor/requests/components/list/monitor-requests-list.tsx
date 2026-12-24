'use client';

import type { ReportRequest } from '@easyesg/contracts';
import {
  Callout,
  COLUMN_SIZE,
  StatusChip,
  STATUS_MEANING,
  toPageSize,
  type DataTableColumn,
} from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useMemo, useState, useTransition } from 'react';
import { useRouter } from '@/i18n/navigation';
import { calendarDay } from '@/lib/legal-date';
import type { Notice } from '@/lib/notice';
import { ROUTES, withQuery } from '@/lib/routes';
import { IndexView } from '@/shared/index-view';
import { ListSearch } from '@/shared/list-search';
import {
  ANSWER_FILTER,
  applyRequestsView,
  isAnswered,
  requestsViewQuery,
  type AskableClient,
  type RequestsView,
} from '../../tools/report-requests';
import { MonitorRequestRowActions } from './monitor-request-row-actions';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';
import { MonitorRequestsToolbar } from './monitor-requests-toolbar';
import styles from '../shared/monitor-requests.module.css';
import { RequestDialogs } from '../dialogs/request-dialogs';
import { MonitorRequestsFirstUse } from '../states/monitor-requests-first-use';
import { MonitorRequestsNoClients } from '../states/monitor-requests-no-clients';
import { MonitorRequestsNoMatch } from '../states/monitor-requests-no-match';

/** S-46's columns. None sorts: the list's one order is the api's, soonest due first. */
const REQUESTS_COLUMN = {
  CLIENT: 'client',
  YEAR: 'year',
  SCOPE: 'scope',
  DUE: 'due',
  ANSWER: 'answer',
  ACTIONS: 'actions',
} as const;

type RequestsColumnKey = (typeof REQUESTS_COLUMN)[keyof typeof REQUESTS_COLUMN];

/**
 * S-46's list (task 247.2; FR-221; UC-225, UC-226; `design_spec.md` S-46), an instance of the Index archetype as S-44 is:
 * each open request with its client, year, scope and due date, and **whether the company has named a report — never
 * which one or how far it has got**, which is the opening's business (task 248; §12.5.6's task-247 row (e)).
 *
 * **The view lives in the address** (UX-4), the dialogues too; the one other state is the notice a done act leaves above
 * the list, which nothing else moves with.
 */
export function MonitorRequestsList({
  requests,
  clients,
  view,
}: {
  readonly requests: readonly ReportRequest[];
  readonly clients: readonly AskableClient[];
  readonly view: RequestsView;
}) {
  const t = useTranslations(MONITOR_REQUESTS_MESSAGES);
  const format = useFormatter();
  const router = useRouter();
  const [, startNavigation] = useTransition();
  const [notice, setNotice] = useState<Notice | null>(null);
  // The page is cut here rather than on the server, so the rows cross the boundary once: the dialogues need every
  // request, a filter never making one *gone* (`server-dedup-props`).
  const page = useMemo(() => applyRequestsView({ requests, view }), [requests, view]);

  const setView = useCallback(
    (next: Partial<RequestsView>) => {
      // Any change but the page's resets it: page 3 of a list that just became one page long reads as *no matches*.
      const query = requestsViewQuery({ ...view, ...next, ...(next.page === undefined ? { page: 1 } : {}) });
      startNavigation(() => router.push(withQuery(ROUTES.MONITOR_REQUESTS, query)));
    },
    [router, view],
  );
  const clearFilters = useCallback(() => setView({ answer: ANSWER_FILTER.ANY, q: '' }), [setView]);

  const columns = useMemo<DataTableColumn<ReportRequest, RequestsColumnKey>[]>(
    () => [
      {
        key: REQUESTS_COLUMN.CLIENT,
        header: t('columns.client'),
        cell: (request) => <span className={styles.name}>{request.clientName}</span>,
      },
      {
        key: REQUESTS_COLUMN.YEAR,
        header: t('columns.year'),
        size: COLUMN_SIZE.FIT,
        // A year is text, never a number ICU would separate.
        cell: (request) => <span className={styles.year}>{String(request.fiscalYear)}</span>,
      },
      {
        key: REQUESTS_COLUMN.SCOPE,
        header: t('columns.scope'),
        cell: (request) => <span>{t(`scope.${request.scope}`)}</span>,
      },
      {
        key: REQUESTS_COLUMN.DUE,
        header: t('columns.due'),
        size: COLUMN_SIZE.FIT,
        cell: (request) => <span>{format.dateTime(calendarDay(request.dueDate), 'calendar')}</span>,
      },
      {
        key: REQUESTS_COLUMN.ANSWER,
        header: t('columns.answer'),
        size: COLUMN_SIZE.FIT,
        cell: (request) =>
          isAnswered(request) ? (
            <span className={styles.answer}>
              <StatusChip meaning={STATUS_MEANING.DONE}>{t('answer.named')}</StatusChip>
              {request.namedAt === null ? null : (
                <span className={`t-caption ${styles.day}`}>{format.dateTime(request.namedAt, 'short')}</span>
              )}
            </span>
          ) : (
            <StatusChip meaning={STATUS_MEANING.WAITING}>{t('answer.awaiting')}</StatusChip>
          ),
      },
      {
        key: REQUESTS_COLUMN.ACTIONS,
        header: t('columns.actions'),
        size: COLUMN_SIZE.FIT,
        cell: (request) => <MonitorRequestRowActions request={request} />,
      },
    ],
    [format, t],
  );

  const askable = clients.length > 0;

  return (
    <>
      {notice === null ? null : (
        <Callout intent={notice.intent} title={notice.title} action={notice.action}>
          {notice.body}
        </Callout>
      )}
      <IndexView<ReportRequest, RequestsColumnKey>
        toolbar={
          <MonitorRequestsToolbar
            search={<ListSearch value={view.q} label={t('searchLabel')} onSearchAction={(q) => setView({ q })} />}
            view={view}
            askable={askable}
            onViewChangeAction={setView}
          />
        }
        page={page}
        caption={t('caption')}
        columns={columns}
        rowKey={(request) => request.id}
        onPageChange={(next) => setView({ page: next })}
        onPageSizeChange={(size) => setView({ pageSize: toPageSize(size) })}
        empty={{
          firstUse: askable ? <MonitorRequestsFirstUse /> : <MonitorRequestsNoClients />,
          filtered: <MonitorRequestsNoMatch onClearAction={clearFilters} />,
        }}
      />
      <RequestDialogs requests={requests} clients={clients} onDoneAction={setNotice} />
    </>
  );
}
