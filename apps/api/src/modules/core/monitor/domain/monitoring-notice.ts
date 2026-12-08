import {
  MONITORING_NOTE,
  MONITORING_NOTICE,
  MONITORING_NOTICE_SIDE,
  MONITORING_SCOPE_WORD,
  NO_MONITORING_PARAM,
  type MonitoringScopeWord,
  type MonitoringNotice,
  type MonitoringNoticeParams,
  type MonitoringNoticeSide,
} from '@api/contracts/monitoring-notice';
import { REPORT_SCOPE, type ReportScope } from '@api/modules/core/disclosure/models/report.model';
import type { MonitoringChange } from '../interfaces/monitoring-announcements.interface';

const CLIENT: readonly MonitoringNoticeSide[] = [MONITORING_NOTICE_SIDE.CLIENT];
const MONITOR: readonly MonitoringNoticeSide[] = [MONITORING_NOTICE_SIDE.MONITOR];
const BOTH: readonly MonitoringNoticeSide[] = [MONITORING_NOTICE_SIDE.CLIENT, MONITORING_NOTICE_SIDE.MONITOR];

/**
 * Which sides each of FR-228's notices reaches (task 251.1; FR-228 behaviour 2; `architecture.md` §12.5.6's task-251 row
 * (2)): **the client** of an access request, a report request, its change or withdrawal, and a reminder; **the monitor**
 * of a grant, a decline, a revocation, a naming and a filing; **both** of an ending (FR-217 behaviour 5 names the
 * client's administrators; the monitor's other people learn what one of them did) and of an expiring and an expired
 * grant (FR-219 behaviour 6). A `Record` over the notice vocabulary, so a notice added without its sides does not
 * compile.
 */
export const SIDES_OF_MONITORING_NOTICE: Readonly<Record<MonitoringNotice, readonly MonitoringNoticeSide[]>> = {
  [MONITORING_NOTICE.ACCESS_REQUESTED]: CLIENT,
  [MONITORING_NOTICE.GRANTED]: MONITOR,
  [MONITORING_NOTICE.DECLINED]: MONITOR,
  [MONITORING_NOTICE.REVOKED]: MONITOR,
  [MONITORING_NOTICE.ENDED]: BOTH,
  [MONITORING_NOTICE.EXPIRING]: BOTH,
  [MONITORING_NOTICE.EXPIRED]: BOTH,
  [MONITORING_NOTICE.REPORT_REQUESTED]: CLIENT,
  [MONITORING_NOTICE.REPORT_CHANGED]: CLIENT,
  [MONITORING_NOTICE.REPORT_WITHDRAWN]: CLIENT,
  [MONITORING_NOTICE.REPORT_NAMED]: MONITOR,
  [MONITORING_NOTICE.REPORT_FILED]: MONITOR,
  [MONITORING_NOTICE.REMINDER]: CLIENT,
};

/** What a change withdraws of the deadline notices a request's due date raised in the client (row (3)). */
export const DEADLINE_WITHDRAWAL = {
  /** Nothing: the request still runs. */
  NONE: 'none',
  /** The request's own: it was withdrawn, or its named report filed. */
  REQUEST: 'request',
  /** Every request of the relationship: access ended, so none of them runs. */
  RELATIONSHIP: 'relationship',
} as const;

export type DeadlineWithdrawal = (typeof DEADLINE_WITHDRAWAL)[keyof typeof DEADLINE_WITHDRAWAL];

/** Which deadline notices each change withdraws — a `Record`, so a notice added without an answer does not compile. */
export const DEADLINE_WITHDRAWAL_OF_NOTICE: Readonly<Record<MonitoringNotice, DeadlineWithdrawal>> = {
  [MONITORING_NOTICE.ACCESS_REQUESTED]: DEADLINE_WITHDRAWAL.NONE,
  [MONITORING_NOTICE.GRANTED]: DEADLINE_WITHDRAWAL.NONE,
  [MONITORING_NOTICE.DECLINED]: DEADLINE_WITHDRAWAL.NONE,
  [MONITORING_NOTICE.REVOKED]: DEADLINE_WITHDRAWAL.RELATIONSHIP,
  [MONITORING_NOTICE.ENDED]: DEADLINE_WITHDRAWAL.RELATIONSHIP,
  // Access still runs until its last day, and so do the requests it answers.
  [MONITORING_NOTICE.EXPIRING]: DEADLINE_WITHDRAWAL.NONE,
  [MONITORING_NOTICE.EXPIRED]: DEADLINE_WITHDRAWAL.RELATIONSHIP,
  [MONITORING_NOTICE.REPORT_REQUESTED]: DEADLINE_WITHDRAWAL.NONE,
  // A change may move the due date; the notices already raised stand, and the next lead time counts from the new date.
  [MONITORING_NOTICE.REPORT_CHANGED]: DEADLINE_WITHDRAWAL.NONE,
  [MONITORING_NOTICE.REPORT_WITHDRAWN]: DEADLINE_WITHDRAWAL.REQUEST,
  [MONITORING_NOTICE.REPORT_NAMED]: DEADLINE_WITHDRAWAL.NONE,
  [MONITORING_NOTICE.REPORT_FILED]: DEADLINE_WITHDRAWAL.REQUEST,
  [MONITORING_NOTICE.REMINDER]: DEADLINE_WITHDRAWAL.NONE,
};

/**
 * Where each notice opens (S-26's destinations, UX-63): the client's S-16, whose *Monitoring access* region lists the
 * monitor and its requests — or, for a reminder about a named report, the report itself; the monitor's S-47 for a naming
 * and a filing, and S-44 for every change of the relationship.
 */
export const linkOfMonitoringNotice = (input: {
  readonly change: MonitoringChange;
  readonly side: MonitoringNoticeSide;
}): string => {
  const { change } = input;
  if (input.side === MONITORING_NOTICE_SIDE.CLIENT) {
    const named = change.request?.namedReportId ?? null;
    return change.notice === MONITORING_NOTICE.REMINDER && named !== null ? `/reports/${named}` : '/organization/users';
  }
  return change.notice === MONITORING_NOTICE.REPORT_NAMED || change.notice === MONITORING_NOTICE.REPORT_FILED
    ? '/monitor/progress'
    : '/monitor/clients';
};

/** Each scope's word in the wording — a `Record`, so a scope added without its word does not compile. */
const SCOPE_WORD: Readonly<Record<ReportScope, MonitoringScopeWord>> = {
  [REPORT_SCOPE.BASIC]: MONITORING_SCOPE_WORD.BASIC,
  [REPORT_SCOPE.BASIC_AND_COMPREHENSIVE]: MONITORING_SCOPE_WORD.COMPREHENSIVE,
};

/**
 * What the notice carries as the side reads it (row (1)): both names, and a request's year — as text, so ICU does not group it — scope and
 * due date where the change is about one, empty where it is not; a reminder's note where one was written; an expiring
 * notice's days left.
 */
export const paramsOfMonitoringNotice = (input: {
  readonly change: MonitoringChange;
  readonly side: MonitoringNoticeSide;
  readonly monitorName: string;
  readonly clientName: string;
}): MonitoringNoticeParams => {
  const { change } = input;
  const note = change.note === null ? '' : change.note;
  return {
    notice: change.notice,
    side: input.side,
    monitorName: input.monitorName,
    clientName: input.clientName,
    fiscalYear: change.request === null ? NO_MONITORING_PARAM : String(change.request.fiscalYear),
    scope: change.request === null ? NO_MONITORING_PARAM : SCOPE_WORD[change.request.scope],
    // A legal date (NFR-34), written in each reader's language at render — never an instant.
    dueDate: change.request === null ? NO_MONITORING_PARAM : { calendarDate: change.request.dueDate.date },
    hasNote: note === '' ? MONITORING_NOTE.NO : MONITORING_NOTE.YES,
    note,
    daysRemaining: change.daysRemaining ?? 0,
  };
};
