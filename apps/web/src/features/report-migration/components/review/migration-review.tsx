'use client';

import type { MigrationReview as MigrationReviewRead, Report } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, ConsequenceDialogue, Panel } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useReducer } from 'react';
import { keepMigratedReportAction, putReportBackAction } from '../../actions/actions';
import {
  DECISION,
  DECISION_EVENT,
  DECISION_OUTCOME,
  INITIAL_DECISION,
  decisionOutcomeOf,
  decisionReducer,
  type Decision,
} from '../../tools/migration-decision';
import { migrationWords } from '../../tools/migration-words';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';
import { OpenReportLink } from '../shared/open-report-link';
import styles from '../shared/migration.module.css';
import { MigrationDecided } from '../states/migration-decided';
import { MigrationLocked } from '../states/migration-locked';
import { MigrationNothingToDecide } from '../states/migration-nothing-to-decide';
import { MigrationUnanswered } from '../states/migration-unanswered';
import { MigrationFields } from './migration-fields';

export interface MigrationReviewProps {
  readonly report: Report;
  readonly review: MigrationReviewRead;
}

/**
 * S-49's card (task 67.20; UC-79; 182/43): what moved and what it touches, and the two decisions — keep the new version,
 * or put the report back, the second through `ConsequenceDialogue`, which says what is discarded before it is
 * confirmed. **The decision's states are one reducer** (`migration-decision.ts`), since confirming the put-back both
 * closes the dialogue and starts the request.
 */
export function MigrationReview({ report, review }: MigrationReviewProps) {
  const t = useTranslations(MIGRATION_MESSAGES);
  const format = useFormatter();
  const [state, dispatch] = useReducer(decisionReducer, INITIAL_DECISION);
  const reportId = report.id;

  const decide = useCallback(
    async (decision: Decision) => {
      dispatch({ type: DECISION_EVENT.SUBMITTED, decision });
      const outcome =
        decision === DECISION.KEEP
          ? await keepMigratedReportAction({ reportId })
          : await putReportBackAction({ reportId });
      dispatch({ type: DECISION_EVENT.ANSWERED, outcome: decisionOutcomeOf({ decision, outcome }) });
    },
    [reportId],
  );

  const words = migrationWords({ report, review, format });

  if (state.outcome === DECISION_OUTCOME.KEPT) {
    return <MigrationDecided decision={DECISION.KEEP} reportId={reportId} words={words} />;
  }
  if (state.outcome === DECISION_OUTCOME.PUT_BACK) {
    return <MigrationDecided decision={DECISION.PUT_BACK} reportId={reportId} words={words} />;
  }
  if (state.outcome === DECISION_OUTCOME.NOTHING_TO_DECIDE) return <MigrationNothingToDecide reportId={reportId} />;

  return (
    <Panel className={styles.card}>
      <h1 className={`t-heading-2 ${styles.title}`}>{t('heading')}</h1>
      <p className={`t-body ${styles.lede}`}>{t('moved', words)}</p>
      <p className="t-body">{t('answersKept')}</p>

      <h2 className="t-heading-4">{t('fields.title')}</h2>
      <MigrationFields fields={review.fields} />

      {state.outcome === DECISION_OUTCOME.LOCKED ? <MigrationLocked report={report} /> : null}
      {state.outcome === DECISION_OUTCOME.UNREACHABLE ? <MigrationUnanswered /> : null}

      <h2 className="t-heading-4">{t('decide')}</h2>
      <p className={`t-body ${styles.hint}`}>{t('keep.hint')}</p>
      <p className={`t-body ${styles.hint}`}>{t('putBack.hint')}</p>
      <div className={styles.actions}>
        <Button
          variant={BUTTON_VARIANT.PRIMARY}
          disabled={state.pending !== null}
          aria-busy={state.pending === DECISION.KEEP}
          onClick={() => void decide(DECISION.KEEP)}
        >
          {t('keep.label')}
        </Button>
        <Button
          variant={BUTTON_VARIANT.SECONDARY}
          disabled={state.pending !== null}
          aria-busy={state.pending === DECISION.PUT_BACK}
          onClick={() => dispatch({ type: DECISION_EVENT.PUT_BACK_ASKED })}
        >
          {t('putBack.label')}
        </Button>
        <OpenReportLink reportId={reportId} />
      </div>

      <ConsequenceDialogue
        open={state.confirmingPutBack}
        title={t('confirm.title')}
        object={t('confirm.object', words)}
        consequence={t('confirm.consequence', words)}
        confirmLabel={t('confirm.confirm')}
        cancelLabel={t('confirm.cancel')}
        busy={state.pending !== null}
        onCancel={() => dispatch({ type: DECISION_EVENT.PUT_BACK_DISMISSED })}
        onConfirm={() => void decide(DECISION.PUT_BACK)}
      />
    </Panel>
  );
}
