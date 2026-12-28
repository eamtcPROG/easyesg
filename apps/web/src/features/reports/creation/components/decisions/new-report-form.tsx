'use client';

import { DEFAULT_REPORT_SCOPE, type ReportingPeriod, type ReportScope } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT, ExpiringCallout, useDismissible } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useOptimistic, useState, useTransition } from 'react';
import { useHydrated } from '@/client/hydration/use-hydrated';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import { failureNotice } from '@/lib/notice';
import { Link, useRouter } from '@/i18n/navigation';
import { ROUTES, reportRoute } from '@/lib/routes';
import { createReportAction } from '../../actions/actions';
import { creationAddress, type CreationChoice, type OfferedEntity } from '../../tools/report-creation';
import { CREATION_QUESTION, unansweredQuestion, type CreationQuestion } from '../../tools/unanswered-question';
import { NewReportCard } from '../frame/new-report-card';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';
import { EntityQuestion } from './entity-question';
import { NewReportAside } from './new-report-aside';
import { PeriodQuestion } from './period-question';
import { QUESTION_ID } from './question-ids';
import { ScopeQuestion } from './scope-question';

/** What the last press of *Create the report* came to, when it was not the report: one or the other, never both. */
const REPLY = { MISSING: 'missing', REFUSED: 'refused' } as const;

type Reply =
  | { readonly kind: typeof REPLY.MISSING; readonly question: CreationQuestion }
  | { readonly kind: typeof REPLY.REFUSED; readonly outcome: ApiOutcome<unknown> };

/**
 * S-39's form (UC-18, UC-192; task 288) — three questions in one card, all from the start, and the confirm at its foot.
 *
 * **The entity and the period stay in the address** (UX-4): choosing one replaces it, so a half-made choice survives a
 * reload and can be shared, and the periods on offer are read for the entity the address names. *Replaces* rather than
 * pushes, because an arrow key moves a radio group's choice, and the browser's Back would then walk through every
 * answer passed on the way instead of leaving the form. **The choice is drawn at the press**, not when the address has
 * answered: `useOptimistic` holds it for the length of the navigation and the address holds it after. **The scope is
 * held here**, S-39's own reading: it is one value with a default, so leaving loses nothing worth a bookmark.
 *
 * **The confirm is never disabled for what is missing** (project owner, 21 Dec 2026): pressed too early it names the
 * unanswered question in its place and puts the reader there, since a control that does nothing and says nothing is the
 * one a first-time reader cannot get past. It is held only until hydrated, as a credential form's submit is (task 153):
 * a press before its handler exists would be heard by nobody.
 */
export function NewReportForm({
  entities,
  periods,
  chosen,
}: {
  readonly entities: readonly OfferedEntity[];
  /** The chosen entity's periods that can take a report; none until one is chosen. */
  readonly periods: readonly ReportingPeriod[];
  /** The choices as the read honoured them, never as the address named them. */
  readonly chosen: CreationChoice;
}) {
  const t = useTranslations(REPORT_CREATION_MESSAGES);
  const tForms = useTranslations('forms');
  const router = useRouter();
  const hydrated = useHydrated();
  const [choice, chooseOptimistically] = useOptimistic(chosen);
  const [, startChoosing] = useTransition();
  const [creating, startCreating] = useTransition();
  // FR-177's default, Basic, chosen until the reader chooses otherwise (task 78.4; §12.5.6's task-182 row (9)).
  const [scope, setScope] = useState<ReportScope>(DEFAULT_REPORT_SCOPE);
  const [reply, setReply] = useState<Reply | null>(null);
  // A refusal leaves after a while, or when closed (design_spec.md §8.1, 28 Sep 2026); a missing answer stays until it
  // is given.
  const [refusal, dismissRefusal] = useDismissible(reply?.kind === REPLY.REFUSED ? reply.outcome : null);
  const missing = reply?.kind === REPLY.MISSING ? reply.question : null;

  const notice =
    refusal === null
      ? null
      : failureNotice({
          outcome: refusal,
          unreachable: { title: t('unreachable.title'), body: t('unreachable.body') },
        });

  const choose = (next: CreationChoice) => {
    setReply(null);
    startChoosing(() => {
      chooseOptimistically(next);
      router.replace(creationAddress(next), { scroll: false });
    });
  };

  const create = () => {
    const question = unansweredQuestion(choice);
    if (question !== null) {
      setReply({ kind: REPLY.MISSING, question });
      // Its first answer, or the one way on where it has none to offer.
      document.getElementById(QUESTION_ID[question])?.querySelector<HTMLElement>('input, a')?.focus();
      return;
    }
    const reportingPeriodId = choice.periodId;
    if (reportingPeriodId === undefined) return;
    setReply(null);
    startCreating(async () => {
      const outcome = await answerOrUnreachable(createReportAction({ reportingPeriodId, scope }));
      if (outcome.status !== API_OUTCOME.Ok) {
        setReply({ kind: REPLY.REFUSED, outcome });
        return;
      }
      // To the report itself, which resolves to the step work should start on (task 35.3's rule).
      // `push` rather than `replace`: the reader came from a list they may want back.
      router.push(reportRoute(outcome.value.id));
    });
  };

  return (
    <NewReportCard
      aside={<NewReportAside period={periods.find((period) => period.id === choice.periodId)} />}
      actions={
        <>
          {notice === null ? null : (
            <div className={styles.refusal}>
              <ExpiringCallout
                intent={notice.intent}
                title={notice.title}
                action={notice.action}
                dismissLabel={tForms('closeMessage')}
                onDismiss={dismissRefusal}
              >
                {notice.body}
              </ExpiringCallout>
            </div>
          )}
          <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
            <Link href={ROUTES.REPORTS}>{t('cancel')}</Link>
          </Button>
          <Button type="button" busy={creating} disabled={!hydrated} onClick={create}>
            {t('submit')}
          </Button>
        </>
      }
    >
      <EntityQuestion
        entities={entities}
        entityId={choice.entityId}
        missing={missing === CREATION_QUESTION.ENTITY}
        // Choosing an entity clears the period: a period id belongs to the entity it was chosen under.
        onChooseAction={(entityId) => choose({ entityId })}
      />
      <PeriodQuestion
        entityId={choice.entityId}
        periods={periods}
        periodId={choice.periodId}
        loading={choice.entityId !== chosen.entityId}
        missing={missing === CREATION_QUESTION.PERIOD}
        onChooseAction={(periodId) => choose({ entityId: choice.entityId, periodId })}
      />
      <ScopeQuestion scope={scope} onChooseAction={setScope} />
    </NewReportCard>
  );
}
