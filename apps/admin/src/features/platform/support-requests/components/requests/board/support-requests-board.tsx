import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  API_OUTCOME,
  SUPPORT_REQUEST_STATUS,
  type ApiFailure,
  type ConsoleSupportRequest,
  type SupportRequestStatus,
} from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, useDismissible, type IndexPage } from '@easyesg/ui';
import { useCallback, useId, useState } from 'react';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { SUPPORT_REQUESTS_QUERY_KEY, markSupportRequest } from '../../../queries/support-requests';
import {
  withSupportRequestsPage,
  withSupportRequestsPageSize,
  withSupportRequestsStatus,
  type SupportRequestsSearch,
  type SupportRequestsView,
} from '../../../tools/support-requests-search';
import { SupportRequestsList } from '../list/support-requests-list';
import { SUPPORT_REQUESTS_MESSAGES } from '../shared/support-requests-messages';

/** The filter's choices: every status, then each one alone. */
const FILTERS: readonly (SupportRequestStatus | null)[] = [null, ...Object.values(SUPPORT_REQUEST_STATUS)];

/**
 * A-22's board, ready (task 239; `design_spec.md` §5.2 A-22; `architecture.md` §12.5.6's task-239 row (5)): the heading,
 * the status filter held in the address, the requests newest first, and each row's marks. **A mark is the one write**,
 * reaching the sender's S-34 at once; a mark the api refused says so above the list and leaves after a while. The
 * question itself is not here — it stays in support's mailbox, and the reference is what finds it.
 */
export function SupportRequestsBoard({
  page,
  view,
  search,
  refreshing,
  onSearchChange,
}: {
  readonly page: IndexPage<ConsoleSupportRequest>;
  readonly view: SupportRequestsView;
  readonly search: SupportRequestsSearch;
  readonly refreshing: boolean;
  readonly onSearchChange: (next: SupportRequestsSearch) => void;
}) {
  const t = useTranslations(SUPPORT_REQUESTS_MESSAGES);
  const titleId = useId();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [shownFailure, dismissFailure] = useDismissible(failure);

  const { mutate, isPending, variables } = useMutation({
    mutationFn: markSupportRequest,
    onSuccess: async (outcome) => {
      if (outcome.status !== API_OUTCOME.Ok) setFailure(outcome);
      await queryClient.invalidateQueries({ queryKey: SUPPORT_REQUESTS_QUERY_KEY });
    },
  });

  // Stable, because the columns are memoised on it — and `reactCompiler` is off (AD-9).
  const mark = useCallback(
    (id: string, status: SupportRequestStatus) => {
      setFailure(null);
      mutate({ id, status });
    },
    [mutate],
  );
  const changePageSize = useCallback(
    (size: number) => onSearchChange(withSupportRequestsPageSize(search, size)),
    [onSearchChange, search],
  );
  const showEvery = useCallback(() => onSearchChange(withSupportRequestsStatus(search, null)), [onSearchChange, search]);

  return (
    <section aria-labelledby={titleId} aria-busy={refreshing} className="flex flex-col gap-[var(--space-5)]">
      <header className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
        <div className="flex flex-col gap-[var(--space-1)]">
          <h1 id={titleId} className="t-heading-1">
            {t('title')}
          </h1>
          <p className="t-body text-[var(--text-muted)]">{t('lede')}</p>
        </div>
        <div role="group" aria-label={t('filter')} className="flex flex-wrap gap-[var(--space-2)]">
          {FILTERS.map((status) => (
            <Button
              key={status ?? 'every'}
              type="button"
              variant={status === view.status ? BUTTON_VARIANT.PRIMARY : BUTTON_VARIANT.SECONDARY}
              aria-pressed={status === view.status}
              onClick={() => onSearchChange(withSupportRequestsStatus(search, status))}
            >
              {status === null ? t('filters.every') : t(`statuses.${status}`)}
            </Button>
          ))}
        </div>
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
        onPageChange={(next) => onSearchChange(withSupportRequestsPage(search, next))}
        onPageSizeChange={changePageSize}
        onShowEvery={showEvery}
      />
    </section>
  );
}
