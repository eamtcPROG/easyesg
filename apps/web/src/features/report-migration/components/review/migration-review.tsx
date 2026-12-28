'use client';

import type { MigrationReview as MigrationReviewRead, Report } from '@easyesg/contracts';
import { ConsequenceDialogue, Panel } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useReducer } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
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
import { MigrationChoices } from './migration-choices';
import { MigrationFields } from './migration-fields';
import { MigrationHead } from './migration-head';
import { MigrationVersions } from './migration-versions';

export interface MigrationReviewProps {
  readonly report: Report;
  readonly review: MigrationReviewRead;
}

/**
 * S-49's card (task 67.20; UC-79; 182/43): what moved and what it touches, the two decisions as matching cards (task 291)
 * and the way to the report beneath them. Putting it back asks through `ConsequenceDialogue`, which says what is
 * discarded before it is confirmed. **The decision's states are one reducer** (`migration-decision.ts`), since confirming the put-back both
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
          ? await answerOrUnreachable(keepMigratedReportAction({ reportId }))
          : await answerOrUnreachable(putReportBackAction({ reportId }));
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
      <MigrationHead words={words} />
      <MigrationVersions words={words} />
      <MigrationFields fields={review.fields} />

      {state.outcome === DECISION_OUTCOME.LOCKED ? <MigrationLocked report={report} /> : null}
      {state.outcome === DECISION_OUTCOME.UNREACHABLE ? <MigrationUnanswered /> : null}

      <MigrationChoices
        words={words}
        pending={state.pending}
        onKeep={() => void decide(DECISION.KEEP)}
        onPutBack={() => dispatch({ type: DECISION_EVENT.PUT_BACK_ASKED })}
      />
      <div className={styles.foot}>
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
