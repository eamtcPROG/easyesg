import {
  API_OUTCOME,
  PROBLEM_TYPE,
  SUPPORT_ACCESS_ORIGIN,
  SUPPORT_ACCESS_STATE,
  type ApiFailure,
  type ApiOutcome,
  type ListResult,
  type SupportAccessLogEntry,
} from '@easyesg/contracts';
import type { IndexPage } from '@easyesg/ui';
import { REALM_READ, realmReadFailureOf, type RealmReadFailure } from '~/realm/tools/realm-read';
import type { LogView } from './support-access-search';

/**
 * What A-07's reads answered, as the arms its regions draw (task 67.9) — the realm's three failures, and for a read
 * under a grant a fourth that means something none of them does.
 */

export type LogRead =
  | { readonly kind: typeof REALM_READ.READY; readonly page: IndexPage<SupportAccessLogEntry> }
  | RealmReadFailure;

/** One page of the log, at the size it was asked for. It has no filter, so what it matched is everything there is. */
export const readLogOutcome = (input: {
  readonly outcome: ApiOutcome<ListResult<SupportAccessLogEntry>>;
  readonly view: LogView;
}): LogRead => {
  const { outcome, view } = input;
  if (outcome.status !== API_OUTCOME.Ok) return realmReadFailureOf(outcome);
  return {
    kind: REALM_READ.READY,
    page: {
      rows: outcome.value.items,
      matched: outcome.value.total,
      total: outcome.value.total,
      page: view.page,
      pageSize: view.pageSize,
    },
  };
};

/** What is still happening: requests an organization has yet to answer, and grants still running. */
export interface InProgress {
  readonly awaiting: readonly SupportAccessLogEntry[];
  readonly active: readonly SupportAccessLogEntry[];
}

export const inProgressOf = (entries: readonly SupportAccessLogEntry[]): InProgress => {
  // Task 238: a grant given with a request to support is *Granted with a request*'s, which lists every running one.
  const asked = entries.filter((entry) => entry.origin === SUPPORT_ACCESS_ORIGIN.OPERATOR_REQUEST);
  return {
    awaiting: asked.filter((entry) => entry.state === SUPPORT_ACCESS_STATE.AWAITING),
    active: asked.filter((entry) => entry.state === SUPPORT_ACCESS_STATE.ACTIVE),
  };
};

/**
 * Whether this operator may read under a grant (task 238; `architecture.md` §12.5.6's task-238 row (1)): one an
 * organization gave with a request to support is support's, any operator's to read; one an operator asked for is that
 * operator's alone. The api decides the same, and refuses whatever this says.
 */
export const mayReadUnder = (input: {
  readonly entry: Pick<SupportAccessLogEntry, 'origin' | 'requesterId'>;
  readonly operatorId: string;
}): boolean =>
  input.entry.origin === SUPPORT_ACCESS_ORIGIN.SUPPORT_REQUEST || input.entry.requesterId === input.operatorId;

/** Whether any grant in a read is running — what keeps *Granted with a request* polling. */
export const anyRunning = (outcome: ApiOutcome<ListResult<SupportAccessLogEntry>> | undefined): boolean =>
  outcome?.status === API_OUTCOME.Ok && outcome.value.items.some((entry) => entry.state === SUPPORT_ACCESS_STATE.ACTIVE);

/**
 * Whether the log is worth asking again soon. **Every read of it is itself a logged acquisition** (FR-79), so it
 * is polled only while something on it can change without this operator acting — an organization answering, or a
 * grant running out — and an idle console writes nothing to the log it is showing.
 */
export const logIsMoving = (outcome: ApiOutcome<ListResult<SupportAccessLogEntry>> | undefined): boolean => {
  if (outcome?.status !== API_OUTCOME.Ok) return false;
  // Every origin: a running grant given with a request moves the log too, its reads arriving as rows.
  return outcome.value.items.some(
    (entry) => entry.state === SUPPORT_ACCESS_STATE.AWAITING || entry.state === SUPPORT_ACCESS_STATE.ACTIVE,
  );
};

/** A read under a grant has one arm the realm's reads do not: the grant is no longer running. */
export const GRANT_READ = {
  ...REALM_READ,
  ENDED: 'ended',
} as const;

export type GrantReadFailure = RealmReadFailure | { readonly kind: typeof GRANT_READ.ENDED };

/**
 * **`support-access-required` is checked before the status**, because it is a 403 and the realm's reading of a 403
 * is *your role does not reach this* — while this one means the grant ended, expired or was never granted, which a
 * Platform Administrator can do something about: ask again.
 */
export const grantReadFailureOf = (failure: ApiFailure): GrantReadFailure =>
  failure.status === API_OUTCOME.Problem && failure.problem.type === PROBLEM_TYPE.SupportAccessRequired
    ? { kind: GRANT_READ.ENDED }
    : realmReadFailureOf(failure);
