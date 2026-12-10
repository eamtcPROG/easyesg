import { useMutation, useQueryClient } from '@tanstack/react-query';
import { REPORT_MIGRATION_STATUS, type MigrationRun } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout, ConsequenceDialogue, useDismissible } from '@easyesg/ui';
import { useReducer } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { retryMigrationRun, revertMigrationRun, runActsKey } from '../../../queries/migration-runs';
import { TAXONOMY_QUERY_SCOPE } from '../../../queries/taxonomy-console';
import { reportsIn, retryOffered, revertOffered, runIsMoving, shownStatuses } from '../../../tools/run-progress';
import { INITIAL_RUN_SUMMARY, RUN_SUMMARY_EVENT, runSummaryReducer } from '../../../tools/run-summary-state';
import { RUN_MESSAGES } from '../shared/run-messages';

/**
 * A run's heading, counts and two acts (task 67.7; UX-123): the retry of what failed, which acts on those reports alone
 * and never restarts the run, and the revert — one step back, confirmed through `ConsequenceDialogue`, which says that
 * an accepted report stays as its organization decided and that anything entered since the move is put back too.
 *
 * The confirmation and the last act's refusal are one reducer (`run-summary-state.ts`): an answered act names both, so a
 * revert that succeeds clears a refusal an earlier retry left. **Both acts are made under `runActsKey`**, which is how
 * the screen follows the worker carrying them out (task 264).
 */
export function RunSummary({ run }: { readonly run: MigrationRun }) {
  const t = useTranslations(RUN_MESSAGES);
  const format = useFormatter();
  const queryClient = useQueryClient();
  const [{ confirming, failure }, dispatch] = useReducer(runSummaryReducer, INITIAL_RUN_SUMMARY);
  const [shownFailure, dismissFailure] = useDismissible(failure);

  const refresh = () => queryClient.invalidateQueries({ queryKey: TAXONOMY_QUERY_SCOPE });
  const retry = useMutation({
    mutationKey: runActsKey(run.id),
    mutationFn: retryMigrationRun,
    onSuccess: refresh,
    onSettled: (outcome) => dispatch({ type: RUN_SUMMARY_EVENT.RETRY_SETTLED, outcome }),
  });
  const revert = useMutation({
    mutationKey: runActsKey(run.id),
    mutationFn: revertMigrationRun,
    onSuccess: refresh,
    onSettled: (outcome) => dispatch({ type: RUN_SUMMARY_EVENT.REVERT_SETTLED, outcome }),
  });

  return (
    <section aria-labelledby="run-heading" className="flex flex-col gap-[var(--space-4)]">
      <h1 id="run-heading" className="t-heading-2">
        {t('title', { from: run.from, to: run.to })}
      </h1>
      <p className="t-body text-[var(--text-muted)]">
        {t('started', { at: format.dateTime(new Date(run.requestedAt), 'stamp'), by: run.requestedBy ?? t('unknownOperator') })}
      </p>
      <p className="t-body">{t(`determinations.${run.determination}`)}</p>

      {run.revertedAt !== null ? (
        <Callout intent={CALLOUT_INTENT.INFO} title={t('reverted.title')} action={null}>
          {t('reverted.body', { at: format.dateTime(new Date(run.revertedAt), 'stamp') })}
        </Callout>
      ) : runIsMoving(run) ? (
        <p role="status" className="t-body">
          {t('moving', { done: run.selected - run.pending, selected: run.selected })}
        </p>
      ) : (
        <Callout intent={CALLOUT_INTENT.SUCCESS} title={t('done.title')} action={null}>
          {t('done.body', {
            moved: reportsIn(run.tally, REPORT_MIGRATION_STATUS.MIGRATED) + reportsIn(run.tally, REPORT_MIGRATION_STATUS.AWAITING_REVIEW) + reportsIn(run.tally, REPORT_MIGRATION_STATUS.ACCEPTED),
            selected: run.selected,
            failed: reportsIn(run.tally, REPORT_MIGRATION_STATUS.FAILED),
          })}
        </Callout>
      )}

      <dl className="flex flex-wrap gap-[var(--space-6)]">
        {shownStatuses(run.tally).map((status) => (
          <div key={status}>
            <dt className="t-label">{t(`statuses.${status}`)}</dt>
            <dd className="t-heading-3">{reportsIn(run.tally, status)}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-[var(--space-3)]">
        {retryOffered(run) ? (
          <Button type="button" busy={retry.isPending} onClick={() => retry.mutate(run.id)}>
            {t('retry', { failed: reportsIn(run.tally, REPORT_MIGRATION_STATUS.FAILED) })}
          </Button>
        ) : null}
        {revertOffered(run) ? (
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={() => dispatch({ type: RUN_SUMMARY_EVENT.REVERT_ASKED })}>
            {t('revert')}
          </Button>
        ) : null}
      </div>
      {shownFailure === null ? null : (
        <ExpiringRefusal failure={shownFailure} title={t('problemTitle')} fallback={t('problemBody')} onDismiss={dismissFailure} />
      )}

      <ConsequenceDialogue
        open={confirming}
        title={t('confirmRevert.title')}
        object={t('title', { from: run.from, to: run.to })}
        consequence={t('confirmRevert.consequence')}
        retained={t('confirmRevert.retained')}
        confirmLabel={t('confirmRevert.confirm')}
        cancelLabel={t('confirmRevert.cancel')}
        busy={revert.isPending}
        onCancel={() => dispatch({ type: RUN_SUMMARY_EVENT.REVERT_CANCELLED })}
        onConfirm={() => revert.mutate(run.id)}
      />
    </section>
  );
}
