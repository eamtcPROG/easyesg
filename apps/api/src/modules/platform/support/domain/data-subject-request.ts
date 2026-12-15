import { calendarDateIn, calendarDaysAfter, type LegalDate } from '@api/contracts/types/time';
import { DATA_SUBJECT_REQUEST_RESPONSE_DAYS, SUPPORT_TIMEZONE } from '../constants/support.constants';
import { DATA_SUBJECT_REQUEST_KIND, type DataSubjectRequestFacts } from '../models/data-subject-request.model';

/**
 * Whether a record's two lists say what its kind can say (task 196; `architecture.md` §12.5.6's task-196 row (3)): no
 * category in both; something kept on an erasure, whose own ticket always is, and on nothing else; and something acted
 * on by every other kind. An erasure may name nothing erased — the ticket was all the platform held. The table's
 * `CHECK`s are the same three, below the application.
 */
export const categoriesFit = (
  record: Pick<DataSubjectRequestFacts, 'kind' | 'categories' | 'retained'>,
): boolean => {
  if (record.categories.some((category) => record.retained.includes(category))) return false;
  if (record.kind === DATA_SUBJECT_REQUEST_KIND.ERASURE) return record.retained.length > 0;
  return record.retained.length === 0 && record.categories.length > 0;
};

/** The day an instant falls on where support works — how a request's arrival and its fulfilment are dated (row (4)). */
export const supportDayOf = (instant: Date): LegalDate => ({
  date: calendarDateIn({ instant, timezone: SUPPORT_TIMEZONE }),
  timezone: SUPPORT_TIMEZONE,
});

/** The last day a request could be carried out in time — the thirtieth after it arrived (NFR-28; row (4)). */
export const dueOn = (record: Pick<DataSubjectRequestFacts, 'receivedOn'>): DataSubjectRequestFacts['receivedOn'] => ({
  date: calendarDaysAfter({ date: record.receivedOn.date, days: DATA_SUBJECT_REQUEST_RESPONSE_DAYS }),
  timezone: record.receivedOn.timezone,
});

/** Whether it was carried out past that day. Both are days in Chișinău, and an ISO date orders as text. */
export const fulfilledLate = (record: Pick<DataSubjectRequestFacts, 'receivedOn' | 'fulfilledOn'>): boolean =>
  record.fulfilledOn.date > dueOn(record).date;

/** Whether two records state the same — a correction that changes nothing (row (2)). Lists are in the vocabulary's order. */
export const statesTheSame = (left: DataSubjectRequestFacts, right: DataSubjectRequestFacts): boolean =>
  left.reference === right.reference &&
  left.kind === right.kind &&
  left.receivedOn.date === right.receivedOn.date &&
  left.fulfilledOn.date === right.fulfilledOn.date &&
  left.categories.join() === right.categories.join() &&
  left.retained.join() === right.retained.join();
