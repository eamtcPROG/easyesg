import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  API_OUTCOME,
  SUPPORT_REQUEST_STATUS,
  type ApiFailure,
  type ConsoleSupportRequest,
  type SupportRequestStatus,
} from '@easyesg/contracts';
import { SegmentedControl, useDismissible, type IndexPage } from '@easyesg/ui';
import { useCallback, useId, useState } from 'react';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import type { SearchChange } from '~/shared/search-change';
import { SUPPORT_REQUESTS_QUERY_KEY, markSupportRequest } from '../../../queries/support-requests';
import { DATA_REQUEST_SUBJECT } from '../../../tools/data-request-fields';
import {
  SUPPORT_VIEW,
  withSupportRequestsPage,
  withSupportRequestsPageSize,
  withSupportRequestsStatus,
  withSupportView,
  type SupportRequestsSearch,
  type SupportRequestsView,
} from '../../../tools/support-requests-search';
import { DataRequestDialog } from '../../shared/data-request-dialog';
import { SUPPORT_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';
import { RequesterErasureDialog } from '../erasure/requester-erasure-dialog';
import { MemberExportDialog } from '../export/member-export-dialog';
import { SupportRequestsList } from '../list/support-requests-list';

/** The filter's choices: every status, then each one alone. */
const FILTERS: readonly (SupportRequestStatus | null)[] = [null, ...Object.values(SUPPORT_REQUEST_STATUS)];

/** What a row's ⋯ opens. */
const ROW_DIALOG = { RECORD: 'record', EXPORT: 'export', ERASE: 'erase' } as const;

interface RowDialog {
  readonly kind: (typeof ROW_DIALOG)[keyof typeof ROW_DIALOG];
  readonly request: ConsoleSupportRequest;
}

/**
 * A-22's board, ready (task 239; `design_spec.md` §5.2 A-22; `architecture.md` §12.5.6's task-239 row (5)): the heading,
 * the status filter held in the address — `packages/ui`'s segmented control since task 265 — the requests newest first,
 * and each row's marks. **A mark is the one write to a request**, reaching the sender's S-34 at once; a mark the api
 * refused says so above the list and leaves after a while. The question itself is not here — it stays in support's
 * mailbox, and the reference is what finds it.
 *
 * **A row's ⋯ records the data-subject request it brought** (task 196), once carried out: the form opens with the row's
 * reference, and a record written opens the list that holds it. **Or it carries the request out** — an erasure (task 197)
 * or an export of the sender's data (task 198) — which writes its own record and lands on the same list.
 */
export function SupportRequestsBoard({
  page,
  view,
  refreshing,
  onSearchChange,
}: {
  readonly page: IndexPage<ConsoleSupportRequest>;
  readonly view: SupportRequestsView;
  readonly refreshing: boolean;
  readonly onSearchChange: SearchChange<SupportRequestsSearch>;
}) {
  const t = useTranslations(SUPPORT_REQUESTS_MESSAGES);
  const titleId = useId();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [shownFailure, dismissFailure] = useDismissible(failure);
  // The dialogue a row opened and the row's request — one value, so never two dialogues and never one with no row.
  const [dialog, setDialog] = useState<RowDialog | null>(null);

  const { mutate, isPending, variables } = useMutation({
    mutationFn: markSupportRequest,
    onSuccess: async (outcome) => {
      if (outcome.status !== API_OUTCOME.Ok) setFailure(outcome);
      await queryClient.invalidateQueries({ queryKey: SUPPORT_REQUESTS_QUERY_KEY });
    },
  });

  // Stable, as everything the list is handed below is, because it is memoized — and `reactCompiler` is off (AD-9).
  const mark = useCallback(
    (id: string, status: SupportRequestStatus) => {
      setFailure(null);
      mutate({ id, status });
    },
    [mutate],
  );
  const recordData = useCallback((request: ConsoleSupportRequest) => setDialog({ kind: ROW_DIALOG.RECORD, request }), []);
  const exportData = useCallback((request: ConsoleSupportRequest) => setDialog({ kind: ROW_DIALOG.EXPORT, request }), []);
  const eraseData = useCallback((request: ConsoleSupportRequest) => setDialog({ kind: ROW_DIALOG.ERASE, request }), []);
  const closeDialog = () => setDialog(null);
  const openRecords = () => onSearchChange((current) => withSupportView(current, SUPPORT_VIEW.DATA));
  const changePage = useCallback(
    (next: number) => onSearchChange((current) => withSupportRequestsPage(current, next)),
    [onSearchChange],
  );
  const changePageSize = useCallback(
    (size: number) => onSearchChange((current) => withSupportRequestsPageSize(current, size)),
    [onSearchChange],
  );
  const showEvery = useCallback(() => onSearchChange((current) => withSupportRequestsStatus(current, null)), [onSearchChange]);

  return (
    <section aria-labelledby={titleId} aria-busy={refreshing} className="flex flex-col gap-[var(--space-5)]">
      <header className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
        <div className="flex flex-col gap-[var(--space-1)]">
          <h1 id={titleId} className="t-heading-1">
            {t('title')}
          </h1>
          <p className="t-body text-[var(--text-muted)]">{t('lede')}</p>
        </div>
        <SegmentedControl
          label={t('filter')}
          options={FILTERS.map((status) => ({
            value: status,
            label: status === null ? t('filters.every') : t(`statuses.${status}`),
          }))}
          value={view.status}
          onValueChange={(status) => onSearchChange((current) => withSupportRequestsStatus(current, status))}
        />
      </header>

      {shownFailure === null ? null : (
        <ExpiringRefusal
          failure={shownFailure}
          title={t('markProblem.title')}
          fallback={t('markProblem.body')}
          onDismiss={dismissFailure}
        />
      )}

      <SupportRequestsList
        page={page}
        filtered={view.status !== null}
        marking={isPending ? (variables?.id ?? null) : null}
        onMark={mark}
        onRecordData={recordData}
        onExportData={exportData}
        onEraseData={eraseData}
        onPageChange={changePage}
        onPageSizeChange={changePageSize}
        onShowEvery={showEvery}
      />

      {dialog?.kind === ROW_DIALOG.RECORD ? (
        <DataRequestDialog
          subject={{ kind: DATA_REQUEST_SUBJECT.TICKET, reference: dialog.request.reference }}
          onClose={closeDialog}
          onRecorded={openRecords}
        />
      ) : null}
      {dialog?.kind === ROW_DIALOG.EXPORT ? (
        <MemberExportDialog request={dialog.request} onClose={closeDialog} onExported={openRecords} />
      ) : null}
      {dialog?.kind === ROW_DIALOG.ERASE ? (
        <RequesterErasureDialog reference={dialog.request.reference} onClose={closeDialog} onErased={openRecords} />
      ) : null}
    </section>
  );
}
