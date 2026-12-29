'use client';

import { DEFAULT_REPORT_SCOPE, type AccountMembership, type ReportScope } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT, ExpiringCallout, useDismissible } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useReducer, useState, useTransition } from 'react';
import { useHydrated } from '@/client/hydration/use-hydrated';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { mayAdminister } from '@/lib/membership';
import { failureNotice } from '@/lib/notice';
import { fieldProblems } from '@/lib/period-fields';
import { Link, useRouter } from '@/i18n/navigation';
import { ROUTES, reportRoute } from '@/lib/routes';
import { createReportAction } from '../../actions/actions';
import { askedDetails, givenDetails, idnoProblem, type CompanyDetailOffers } from '../../tools/company-details';
import { creationMarks } from '../../tools/creation-marks';
import { creationRequest } from '../../tools/creation-request';
import { choiceOf, CREATION_EVENT, creationReducer, initialCreation } from '../../tools/creation-state';
import { honouredChoice } from '../../tools/honoured-choice';
import { isChoosable, offeredYears, YEAR_STANDING, type YearPeriod } from '../../tools/offered-years';
import { creationQuery, type CreationChoice, type OfferedEntity } from '../../tools/report-creation';
import { unansweredQuestion } from '../../tools/unanswered-question';
import { NewReportCard } from '../frame/new-report-card';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';
import { CompanyDetailsSection } from './company-details-section';
import { EntityQuestion } from './entity-question';
import { NewReportAside } from './new-report-aside';
import { OpenYear } from './open-year';
import { COMPANY_IDNO_ID, DATE_ID, QUESTION_ID } from './question-ids';
import { ScopeQuestion } from './scope-question';
import { YearQuestion } from './year-question';
import { YearToOpen } from './year-to-open';

/** The first thing in a question that a reader can act on: an answer, a way on, or the sentence that is the answer. */
const ANSWERABLE = 'input:not(:disabled), a, [tabindex]';

/**
 * The choice, kept in the address without asking the server for the page again: everything the screen needs came with it.
 * **Replaces rather than pushes**, because an arrow key moves a radio group's choice, and the browser's Back would then
 * walk through every answer passed on the way instead of leaving the form.
 */
const keepInAddress = (choice: CreationChoice) => {
  const query = creationQuery(choice);
  window.history.replaceState(null, '', query === '' ? window.location.pathname : `${window.location.pathname}?${query}`);
};

/**
 * S-39's form (UC-18, UC-56, UC-192; tasks 288, 312) — everything a report needs to start, in one card: the company
 * where there is a choice of one, the year, and how much of the standard it covers; the confirm at its foot.
 *
 * **A year nobody has opened is opened by the confirm** (task 312): its dates and its due date are asked here, and one
 * request opens the year and creates the report or does neither. So a person who has just founded an organization never
 * has to learn what a period is before they can start.
 *
 * **What the company's record lacks is asked here too** (task 314), of a reader who may write to it, and goes to the
 * record with the report. None of it is required; a mistyped IDNO is the one thing among it that holds the confirm.
 *
 * **The company and the year stay in the address** (UX-4), so a half-made choice survives a reload and can be shared;
 * what is typed under the year does not, and leaving asks nothing. **No request follows a choice**: every period the
 * organization has came with the page, so the years a company can take are worked out at the press.
 *
 * **The confirm is never disabled for what is missing** (project owner, 21 Dec 2026): pressed too early it names what is
 * missing in its place and puts the reader there, since a control that does nothing and says nothing is the one a
 * first-time reader cannot get past. It is held only until hydrated, as a credential form's submit is (task 153): a
 * press before its handler exists would be heard by nobody.
 */
export function NewReportForm({
  entities,
  periods,
  membership,
  currentYear,
  asked,
  offers,
}: {
  readonly entities: readonly OfferedEntity[];
  /** Every period of the organization's, whichever company's. */
  readonly periods: readonly YearPeriod[];
  readonly membership: AccountMembership | null;
  /** Chișinău's year, read on the server — never this browser's clock. */
  readonly currentYear: number;
  /** The choices the address names, as it names them; what of them holds is decided here. */
  readonly asked: CreationChoice;
  /** What a company's missing details are chosen from — `null` where this reader is asked for none. */
  readonly offers: CompanyDetailOffers | null;
}) {
  const t = useTranslations(REPORT_CREATION_MESSAGES);
  const tForms = useTranslations('forms');
  const router = useRouter();
  const hydrated = useHydrated();
  const [creating, startCreating] = useTransition();

  const mayOpen = mayAdminister(membership);
  const yearsOf = (entityId: string | undefined) => offeredYears({ currentYear, periods, entityId, mayOpen });
  const [state, dispatch] = useReducer(creationReducer, undefined, () =>
    initialCreation(honouredChoice({ asked, entities, yearsOf })),
  );
  // FR-177's default, Basic, chosen until the reader chooses otherwise (task 78.4; §12.5.6's task-182 row (9)).
  const [scope, setScope] = useState<ReportScope>(DEFAULT_REPORT_SCOPE);

  const choice = choiceOf(state);
  const years = yearsOf(choice.entityId);
  const chosen = years.find(({ year }) => year === choice.year);
  // The year as it can be reported on now: one that has gained its report since is no longer an answer.
  const year = chosen !== undefined && isChoosable(chosen) ? chosen.year : undefined;
  const marks = creationMarks({ state, chosen });

  const missing = entities.find(({ id }) => id === choice.entityId)?.missing ?? [];
  const { details } = state;
  const askedOf = { details, asked: askedDetails({ missing, offers }) };
  const mistyped = idnoProblem(askedOf);

  // A refusal leaves after a while, or when closed (design_spec.md §8.1, 28 Sep 2026); the fields it named stay marked.
  const [refusal, dismissRefusal] = useDismissible(state.refusal);
  const notice =
    refusal === null
      ? null
      : failureNotice({
          outcome: refusal,
          unreachable: { title: t('unreachable.title'), body: t('unreachable.body') },
        });

  const chooseEntity = (entityId: string) => {
    const kept = honouredChoice({ asked: { entityId, year }, entities, yearsOf });
    dispatch({ type: CREATION_EVENT.ENTITY_CHOSEN, choice: kept });
    keepInAddress(kept);
  };

  const chooseYear = (next: number) => {
    dispatch({ type: CREATION_EVENT.YEAR_CHOSEN, year: next });
    keepInAddress({ entityId: choice.entityId, year: next });
  };

  /** Says what is missing in its place, and puts the reader there. */
  const sendTo = (place: HTMLElement | null | undefined) => {
    dispatch({ type: CREATION_EVENT.INCOMPLETE });
    place?.focus();
  };

  const create = () => {
    const question = unansweredQuestion({ entityId: choice.entityId, year });
    // The page's order: the details come before the year, and none is asked of a company not chosen yet.
    if (mistyped !== null) {
      sendTo(document.getElementById(COMPANY_IDNO_ID));
      return;
    }
    if (question !== null || choice.entityId === undefined) {
      const place = question === null ? null : document.getElementById(QUESTION_ID[question]);
      sendTo(place?.querySelector<HTMLElement>(ANSWERABLE));
      return;
    }
    const open = chosen?.period;
    const problem =
      open === undefined ? fieldProblems({ value: state.period, checked: true, refused: [] }).at(0) : undefined;
    const input = creationRequest({
      entityId: choice.entityId,
      open,
      period: state.period,
      scope,
      entityDetails: givenDetails(askedOf),
    });
    if (problem !== undefined || input === null) {
      sendTo(problem === undefined ? null : document.getElementById(DATE_ID[problem.field]));
      return;
    }

    dispatch({ type: CREATION_EVENT.SUBMITTED });
    startCreating(async () => {
      const outcome = await answerOrUnreachable(createReportAction(input));
      if (outcome.status !== API_OUTCOME.Ok) {
        dispatch({ type: CREATION_EVENT.REFUSED, outcome });
        return;
      }
      // To the report itself, which resolves to the step work should start on (task 35.3's rule).
      // `push` rather than `replace`: the reader came from a list they may want back.
      router.push(reportRoute(outcome.value.id));
    });
  };

  return (
    <NewReportCard
      aside={<NewReportAside open={chosen?.period} start={year === undefined ? null : state.period.start} />}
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
        missing={marks.entityMissing}
        onChooseAction={chooseEntity}
      />
      {offers === null || askedOf.asked.length === 0 ? null : (
        <CompanyDetailsSection
          asked={askedOf.asked}
          details={details}
          offers={offers}
          problem={state.checked ? mistyped : null}
          onEditAction={(patch) => dispatch({ type: CREATION_EVENT.DETAILS_EDITED, patch })}
        />
      )}
      <YearQuestion years={years} year={year} mayOpen={mayOpen} problem={marks.year} onChooseAction={chooseYear}>
        {chosen?.standing === YEAR_STANDING.TO_OPEN ? (
          <YearToOpen
            period={state.period}
            changingDates={state.changingDates}
            problems={marks}
            onChangeDatesAction={() => dispatch({ type: CREATION_EVENT.DATES_REQUESTED })}
            onEditAction={(patch) => dispatch({ type: CREATION_EVENT.PERIOD_EDITED, patch })}
          />
        ) : null}
        {chosen?.standing === YEAR_STANDING.OPEN && chosen.period !== undefined ? (
          <OpenYear period={chosen.period} />
        ) : null}
      </YearQuestion>
      <ScopeQuestion scope={scope} onChooseAction={setScope} />
    </NewReportCard>
  );
}
