'use client';

import {
  Button,
  ConsequenceDialogue,
  FormErrorSummary,
  RecordCard,
  ReportingPeriodPicker,
  periodRangeIsOrdered,
  reportingPeriodFieldIds,
  type ReportingPeriodValue,
} from '@easyesg/ui';
import type { PeriodReopening, ReportingEntity, ReportingPeriod } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { useMemo, useReducer, useState, useTransition } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { useRouter } from '@/i18n/navigation';
import { API_OUTCOME } from '@/lib/api-outcome';
import { noticeFromOutcome } from '@/lib/notice';
import { GuardedLink, LeaveGuardContext, type LeaveGuard } from '@/shared/leave-guard';
import { RecordNotice } from '@/shared/record-notice';
import { legalDate } from '@/lib/legal-date';
import type { PeriodsFrom } from '@/lib/periods-from';
import { periodRoute } from '@/lib/routes';
import {
  FIELD_PROBLEM,
  fieldProblems,
  fiscalYearChoices,
  missingFields,
  refusedFields,
  withCalendarYearDates,
  type FieldProblem,
  type PeriodField,
  type RequiredField,
} from '../../tools/period-fields';
import { periodStanding } from '../../tools/periods';
import {
  INITIAL_PERIOD_RECORD_STATE,
  PERIOD_DIALOGUE,
  PERIOD_RECORD_EVENT,
  PERIOD_REPORT,
  periodRecordReducer,
  periodValueDiffers,
  visibleNotice,
  type PeriodDialogue,
} from '../../tools/record-state';
import {
  lockPeriodAction,
  openPeriodAction,
  reopenPeriodAction,
  updatePeriodAction,
} from '../../actions/actions';
import { NewPeriodAside } from '../aside/new-period-aside';
import { PeriodAside } from '../aside/period-aside';
import { LockPeriodDialog } from '../dialogs/lock-period-dialog';
import { ReopenPeriodDialog } from '../dialogs/reopen-period-dialog';
import { LockedPeriodFacts } from '../locked/locked-period-facts';
import { LockedPeriodNotice } from '../locked/locked-period-notice';
import { PeriodStandingChip } from '../shared/period-standing-chip';
import { PeriodsBackBar } from '../shared/periods-back-bar';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * S-14's Record (UC-56 … UC-58) — open a period, edit its shell, lock it, reopen it.
 *
 * **This file holds the period's values and commits them; what it draws is its parts'** — the side column's (`../aside/`),
 * the two questions (`../dialogs/`) and a locked period read rather than edited (`../locked/`).
 *
 * **Lock and reopen are designed states rather than confirmations bolted on**, which is the task
 * row's own wording and UX-71's requirement: both are irreversible-class, so each is visually and
 * verbally distinguished from saving, and each **states its compensating mechanism** before it
 * happens. Locking says reopening is the only way back and that it is recorded; reopening says the
 * record is permanent.
 *
 * **Both ways out ask before leaving unsaved changes** — this file answers the guard (`shared/leave-guard.tsx`),
 * because it is what knows whether anything is unsaved.
 *
 * **The fiscal year is chosen from a list, and a save says which field is wrong** (project owner, 30 Sep
 * 2026). The years are the last five and the next, around Chișinău's current year, which the section
 * reads on the server; a year another period holds is listed disabled, and choosing one fills empty
 * dates with its calendar year (`tools/period-fields.ts`). A save pressed with something missing is
 * refused here, before any request, and each field then says what it lacks, with a summary above
 * them (UX-111); an overlap refusal marks the two dates beside the api's own sentence, and a year refusal — a race, or
 * another client, since the list never offers a held year — marks the year (task 186).
 *
 * State is a reducer in `record-state.ts`; the dates are one `ReportingPeriodPicker` rather than
 * four fields, because §11.5 reserves that component for exactly this screen.
 */
/** The four controls' ids, so the summary's links land on the fields the picker renders. */
const FIELD_IDS = reportingPeriodFieldIds();

/** What each required field says when a save finds it empty. */
const MISSING_MESSAGE = {
  fiscalYear: 'record.fiscalYearRequired',
  start: 'record.startRequired',
  end: 'record.endRequired',
} as const satisfies Record<RequiredField, string>;
export interface PeriodRecordFormProps {
  /** The entity the period belongs to — its id for the addresses, its name for the trail. Nothing more crosses. */
  readonly entity: Pick<ReportingEntity, 'id' | 'name'>;
  /** Absent in create mode. §4.6's Record covers both, as S-13's does. */
  readonly period?: ReportingPeriod;
  readonly reopenings: readonly PeriodReopening[];
  /** Chișinău's year, read on the server — never this browser's clock (the footer's rule). */
  readonly currentYear: number;
  /** The years the entity's periods already hold, this one's included; `fiscalYearChoices` frees its own. */
  readonly takenYears: readonly number[];
  /** Where the reader came from (`periods-from.ts`), carried back to the list so its arrow still leads there. */
  readonly from: PeriodsFrom | null;
}

const toValue = (period?: ReportingPeriod): ReportingPeriodValue => ({
  fiscalYear: period ? String(period.fiscalYear) : '',
  start: period?.periodStart.date ?? '',
  end: period?.periodEnd.date ?? '',
  due: period?.dueDate?.date ?? '',
});

export function PeriodRecordForm({
  entity,
  period,
  reopenings,
  currentYear,
  takenYears,
  from,
}: PeriodRecordFormProps) {
  const entityId = entity.id;
  const t = useTranslations(PERIODS_MESSAGES);
  const tForms = useTranslations('forms');
  const router = useRouter();
  const [, startNavigation] = useTransition();
  const [state, dispatch] = useReducer(periodRecordReducer, INITIAL_PERIOD_RECORD_STATE);
  const [value, setValue] = useState<ReportingPeriodValue>(() => toValue(period));

  const locked = period?.lockedAt != null;
  const ordered = periodRangeIsOrdered(value);
  // What leaving would lose. Nothing, once the period is locked: its record takes no edit.
  const dirty = !locked && periodValueDiffers(value, toValue(period));
  const title = period ? t('record.titleYear', { year: String(period.fiscalYear) }) : t('record.createTitle');

  // A year as a string, never a number ICU would group ("2 026"); a taken year says why it cannot be chosen.
  const fiscalYears = fiscalYearChoices({ currentYear, takenYears, ownYear: period?.fiscalYear }).map(
    ({ year, taken }) => ({
      value: String(year),
      label: String(year),
      disabled: taken,
      description: taken ? t('record.fiscalYearTaken') : undefined,
    }),
  );

  // One list feeds both the fields' messages and the summary, so they cannot disagree.
  const problems = fieldProblems({
    value,
    checked: state.checked,
    refused: state.report?.kind === PERIOD_REPORT.REFUSED ? state.report.fields : [],
  });
  const messageFor = (field: RequiredField, problem: FieldProblem): string => {
    if (problem === FIELD_PROBLEM.RANGE) return t('record.rangeInvalid');
    if (problem === FIELD_PROBLEM.OVERLAPS) return t('record.datesOverlap');
    if (problem === FIELD_PROBLEM.TAKEN) return t('record.fiscalYearHeld');
    return t(MISSING_MESSAGE[field]);
  };
  const fieldErrors: Partial<Record<PeriodField, string>> = Object.fromEntries(
    problems.map(({ field, problem }) => [field, messageFor(field, problem)]),
  );

  // Rebuilt only when `dirty` moves, so the links reading it do not re-render on every keystroke; `dispatch` is stable
  // by React's guarantee.
  const guard = useMemo<LeaveGuard>(
    () => ({
      holds: (href) => {
        if (!dirty) return false;
        dispatch({ type: PERIOD_RECORD_EVENT.LEAVE_REQUESTED, href });
        return true;
      },
    }),
    [dirty],
  );

  /** One translation for all four writes, through the shared helper rather than a fourth copy. */
  const settle = (outcome: Parameters<typeof noticeFromOutcome>[0]['outcome']): boolean => {
    dispatch({
      type: PERIOD_RECORD_EVENT.SETTLED,
      report: {
        kind: outcome.status === API_OUTCOME.Ok ? PERIOD_REPORT.SAVED : PERIOD_REPORT.REFUSED,
        notice: noticeFromOutcome({
          outcome,
          success: { title: t('saved.title'), body: t('saved.body') },
          unreachable: { title: t('error.unreachable.title'), body: t('error.unreachable.body') },
        }),
        fields: refusedFields(outcome),
      },
    });
    return outcome.status === API_OUTCOME.Ok;
  };

  const save = () => {
    // Refused here, and said: every field that is missing or out of order now names itself.
    if (!ordered || missingFields(value).length > 0) {
      dispatch({ type: PERIOD_RECORD_EVENT.INCOMPLETE });
      return;
    }
    dispatch({ type: PERIOD_RECORD_EVENT.SUBMITTED });
    void (async () => {
      const dates = {
        periodStart: legalDate(value.start)!,
        periodEnd: legalDate(value.end)!,
        dueDate: legalDate(value.due),
      };
      const fiscalYear = Number(value.fiscalYear);
      const outcome = period
        ? await answerOrUnreachable(updatePeriodAction({ periodId: period.id, patch: { fiscalYear, ...dates } }))
        : await answerOrUnreachable(openPeriodAction({ reportingEntityId: entityId, fiscalYear, ...dates }));
      const ok = settle(outcome);
      // A created period gets its own address, so the reader can return to it (UX-4).
      if (ok && !period && outcome.status === API_OUTCOME.Ok) {
        const created = outcome.value;
        startNavigation(() => router.push(periodRoute({ entityId, periodId: created.id, from })));
      }
    })();
  };

  const lock = () => {
    if (!period) return;
    dispatch({ type: PERIOD_RECORD_EVENT.SUBMITTED });
    void (async () => settle(await answerOrUnreachable(lockPeriodAction({ periodId: period.id }))))();
  };

  const reopen = (reason: string) => {
    if (!period) return;
    dispatch({ type: PERIOD_RECORD_EVENT.SUBMITTED });
    void (async () => settle(await answerOrUnreachable(reopenPeriodAction({ periodId: period.id, reason }))))();
  };

  const ask = (dialogue: PeriodDialogue) => dispatch({ type: PERIOD_RECORD_EVENT.DIALOGUE_REQUESTED, dialogue });
  const dismiss = () => dispatch({ type: PERIOD_RECORD_EVENT.DISMISSED });

  return (
    <LeaveGuardContext.Provider value={guard}>
      <RecordCard
        bar={<PeriodsBackBar entity={entity} record={title} from={from} linkComponent={GuardedLink} />}
        title={title}
        state={period ? <PeriodStandingChip standing={periodStanding(period)} /> : null}
        summary={t('record.lede')}
        notice={locked ? <LockedPeriodNotice onReopenRequestedAction={() => ask(PERIOD_DIALOGUE.REOPEN)} /> : null}
        // Derived, not stored: a success says *the record on screen is what was saved*, which stops being true the
        // moment the picker differs — while a refusal stands until the next attempt (§8.1's Success row).
        answer={<RecordNotice notice={visibleNotice(state, dirty)} />}
        actions={
          locked ? null : (
            // Never disabled for what is missing: a button that refuses in silence says nothing about which field is
            // wrong, and a press here names them.
            <Button type="button" busy={state.pending} onClick={save}>
              {period ? t('record.save') : t('record.create')}
            </Button>
          )
        }
        aside={
          period ? (
            <PeriodAside
              period={period}
              reopenings={reopenings}
              onLockRequestedAction={() => ask(PERIOD_DIALOGUE.LOCK)}
            />
          ) : (
            <NewPeriodAside />
          )
        }
      >
        {locked ? (
          <LockedPeriodFacts period={period} />
        ) : (
          <>
            <FormErrorSummary
              title={tForms('summaryTitle')}
              items={problems.map(({ field, problem }) => ({
                fieldId: FIELD_IDS[field],
                message: messageFor(field, problem),
              }))}
            />

            <ReportingPeriodPicker
              value={value}
              onChange={(next) => setValue((previous) => withCalendarYearDates({ previous, next }))}
              fiscalYears={fiscalYears}
              placeholders={{ fiscalYear: t('record.fiscalYearPlaceholder') }}
              errors={fieldErrors}
              disabled={state.pending}
              labels={{
                fiscalYear: t('record.fiscalYear'),
                start: t('record.start'),
                end: t('record.end'),
                due: t('record.due'),
              }}
              help={{
                fiscalYear: t('record.fiscalYearHelp'),
                end: t('record.endHelp'),
                due: t('record.dueHelp'),
              }}
              rangeMessage={t('record.rangeInvalid')}
            />
          </>
        )}
      </RecordCard>

      {period ? (
        <LockPeriodDialog
          entity={entity}
          period={period}
          open={state.dialogue === PERIOD_DIALOGUE.LOCK}
          busy={state.pending}
          onConfirmAction={lock}
          onCancelAction={dismiss}
        />
      ) : null}
      {locked ? (
        <ReopenPeriodDialog
          open={state.dialogue === PERIOD_DIALOGUE.REOPEN}
          busy={state.pending}
          onConfirmAction={reopen}
          onCancelAction={dismiss}
        />
      ) : null}

      {/* Leaving with changes unsaved — S-13's question in the form layer's words. The object is the record by name,
          and what survives is what was stored, of which a new period has nothing, so its dialogue says only what is
          lost. */}
      <ConsequenceDialogue
        open={state.leaving !== null}
        object={title}
        title={tForms('record.leave.title')}
        consequence={tForms('record.leave.consequence')}
        retained={period ? tForms('record.leave.retained') : undefined}
        confirmLabel={tForms('record.leave.confirm')}
        cancelLabel={tForms('record.leave.cancel')}
        onConfirm={() => {
          if (state.leaving === null) return;
          router.push(state.leaving);
          dispatch({ type: PERIOD_RECORD_EVENT.LEAVE_CONFIRMED });
        }}
        onCancel={() => dispatch({ type: PERIOD_RECORD_EVENT.LEAVE_DISMISSED })}
      />
    </LeaveGuardContext.Provider>
  );
}
