import type { ReportingPeriodValue } from '@easyesg/ui';
import type { ApiOutcome } from '@/lib/api-outcome';
import { FIELD_PROBLEM, refusedFields, withCalendarYearDates } from '@/lib/period-fields';
import { NO_DETAILS, type CompanyDetails } from './company-details';
import type { CreationChoice } from './report-creation';

/**
 * What S-39's form holds between presses (task 312): the company, the year with the dates it would be opened with, and
 * what the last press of *Create the report* came to. A reducer because one press moves several of these at once —
 * choosing a year writes its dates, clears the due date, folds the date fields away and forgets the last answer.
 *
 * The scope is not here: it always holds an answer and nothing else moves with it.
 */
export interface CreationState {
  readonly entityId?: string;
  /** What the company's record lacks, as given so far (task 314): the company's, so a year leaves them and another company empties them. */
  readonly details: CompanyDetails;
  /** S-14's four values, the year among them, so one set of rules marks both screens' fields. */
  readonly period: ReportingPeriodValue;
  /** The dates are being edited: two fields in the place of the sentence. */
  readonly changingDates: boolean;
  /** *Create the report* was pressed with something missing or out of order, and nothing has been chosen since. */
  readonly checked: boolean;
  /** The last answer, when it was not the report. */
  readonly refusal: ApiOutcome<unknown> | null;
}

const NO_YEAR: ReportingPeriodValue = { fiscalYear: '', start: '', end: '', due: '' };

/** A year's period as it opens unless the reader says otherwise: the calendar year, and no due date (FR-21). */
const calendarYear = (year: number | undefined): ReportingPeriodValue =>
  year === undefined
    ? NO_YEAR
    : withCalendarYearDates({ previous: NO_YEAR, next: { ...NO_YEAR, fiscalYear: String(year) } });

/** The form as it opens, given what the address asked for and the screen could keep (`honouredChoice`). */
export const initialCreation = ({ entityId, year }: CreationChoice): CreationState => ({
  entityId,
  details: NO_DETAILS,
  period: calendarYear(year),
  changingDates: false,
  checked: false,
  refusal: null,
});

/** The two choices the address carries, as the form holds them. */
export const choiceOf = ({ entityId, period }: CreationState): CreationChoice => ({
  entityId,
  year: period.fiscalYear === '' ? undefined : Number(period.fiscalYear),
});

export const CREATION_EVENT = {
  ENTITY_CHOSEN: 'entity_chosen',
  DETAILS_EDITED: 'details_edited',
  YEAR_CHOSEN: 'year_chosen',
  DATES_REQUESTED: 'dates_requested',
  PERIOD_EDITED: 'period_edited',
  INCOMPLETE: 'incomplete',
  SUBMITTED: 'submitted',
  REFUSED: 'refused',
} as const;

export type CreationEvent =
  /** The choice is what the new company leaves standing: its year is dropped where that company cannot take it. */
  | { readonly type: typeof CREATION_EVENT.ENTITY_CHOSEN; readonly choice: CreationChoice }
  | { readonly type: typeof CREATION_EVENT.DETAILS_EDITED; readonly patch: Partial<CompanyDetails> }
  | { readonly type: typeof CREATION_EVENT.YEAR_CHOSEN; readonly year: number }
  | { readonly type: typeof CREATION_EVENT.DATES_REQUESTED }
  | { readonly type: typeof CREATION_EVENT.PERIOD_EDITED; readonly patch: Partial<Omit<ReportingPeriodValue, 'fiscalYear'>> }
  | { readonly type: typeof CREATION_EVENT.INCOMPLETE }
  | { readonly type: typeof CREATION_EVENT.SUBMITTED }
  | { readonly type: typeof CREATION_EVENT.REFUSED; readonly outcome: ApiOutcome<unknown> };

/** A refusal about the dates is shown at the dates, so they have to be fields. */
const namesTheDates = (outcome: ApiOutcome<unknown>): boolean =>
  refusedFields(outcome).some(({ problem }) => problem === FIELD_PROBLEM.OVERLAPS);

export function creationReducer(state: CreationState, event: CreationEvent): CreationState {
  switch (event.type) {
    case CREATION_EVENT.ENTITY_CHOSEN: {
      const { entityId, year } = event.choice;
      // The same year under another company keeps what was typed for it.
      const kept = year !== undefined && year === choiceOf(state).year;
      return { ...(kept ? state : initialCreation({ year })), entityId, details: NO_DETAILS, checked: false, refusal: null };
    }
    case CREATION_EVENT.DETAILS_EDITED:
      return { ...state, details: { ...state.details, ...event.patch } };
    case CREATION_EVENT.YEAR_CHOSEN:
      return { ...initialCreation({ entityId: state.entityId, year: event.year }), details: state.details };
    case CREATION_EVENT.DATES_REQUESTED:
      return { ...state, changingDates: true };
    case CREATION_EVENT.PERIOD_EDITED:
      return { ...state, period: { ...state.period, ...event.patch } };
    case CREATION_EVENT.INCOMPLETE:
      return { ...state, checked: true, refusal: null };
    case CREATION_EVENT.SUBMITTED:
      return { ...state, checked: false, refusal: null };
    case CREATION_EVENT.REFUSED:
      return { ...state, refusal: event.outcome, changingDates: state.changingDates || namesTheDates(event.outcome) };
  }
}
