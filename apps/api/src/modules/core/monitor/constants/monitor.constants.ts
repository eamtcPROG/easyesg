/**
 * The monitoring module's names (task 245; FR-213 … FR-217; `architecture.md` §12.5.6's task-245 row).
 */

/**
 * The request throttle per monitor and client (row (3)), held in configuration: `{ windowHours }`, measured from the
 * latest relationship the monitor created for that client — the matched organization, or the invited address while the
 * request waits — whatever became of it. The advisor's rule (182/146), carried over.
 */
export const MONITOR_REQUEST_THROTTLE_CONFIG_KIND = 'monitor_request_throttle';
export const MONITOR_REQUEST_THROTTLE_CONFIG_SCOPE = 'global';

/**
 * The day's ceiling on invitation emails per monitoring organization (row (4)), held in configuration: `{ perDay }`,
 * counted over the waiting requests the monitor created since midnight in `MONITOR_DAY_TIMEZONE`.
 */
export const MONITOR_INVITATION_CAP_CONFIG_KIND = 'monitor_invitation_cap';
export const MONITOR_INVITATION_CAP_CONFIG_SCOPE = 'global';

/** The zone whose calendar day the invitation cap counts (row (4)). */
export const MONITOR_DAY_TIMEZONE = 'Europe/Chisinau';

/**
 * A request that matched no organization, written on the request's own transaction for the worker to mail the invited
 * address (row (11)). Its payload is `MonitorClientInvited`; its job id, the row's key, keeps a redelivery from mailing
 * twice.
 */
export const MONITOR_CLIENT_INVITED = 'monitor.client_invited';

/** What the invitation carries — the monitor's name as it stood, since the worker reads no tenant's record (§7.6). */
export interface MonitorClientInvited {
  readonly relationshipId: string;
  readonly monitorName: string;
  readonly clientName: string;
  readonly email: string;
  readonly locale: string;
}

/**
 * The outbox event the database writes when a relationship's shared copy may no longer match its source (task 249.1;
 * FR-229): a client's save on a shared report, a validation run, the filed mark, a request's naming or withdrawal, or
 * the relationship's state. **Written by the triggers of migration `1796342400000`, which spell it literally** — a
 * migration is frozen history — so this is the worker's copy of their name, as `MONITOR_CLIENT_INVITED` is the request
 * tier's. Its payload is `{ relationshipId }`; the outbox row's organization is the monitor's.
 */
export const MONITOR_SHARED_COPY_STALE = 'monitor.shared_copy_stale';

/** The night's comparison of every monitor's copy with its clients' reports (task 249.3; FR-229 behaviour 5). */
export const MONITOR_SHARED_COPY_CHECK = 'monitor.shared_copy_check';

/** After the night's expiry (`00:05`) has ended what ran out, and before the morning's notices. */
export const MONITOR_SHARED_COPY_CHECK_SLOT = { at: '02:30', timezone: MONITOR_DAY_TIMEZONE } as const;

/**
 * How lately a change may have made a copy stale and still be on its way rather than in disagreement (NFR-111, §4.18):
 * a minute, six times NFR-111's 10 s, so a copy the check finds behind its source is one the worker has not followed.
 */
export const SHARED_COPY_IN_FLIGHT_MS = 60_000;

/**
 * A change FR-228 tells (task 251.1; §12.5.6's task-251 row (1), (2)): an act on a monitoring relationship or a report
 * request, written on the act's own transaction — or the night's expiry, or a filing — for the worker to tell each side
 * bound to itself. Its payload is `MonitoringChange`; its job id, the row's key, keeps a redelivery from telling twice.
 */
export const MONITORING_CHANGED = 'monitor.monitoring_changed';

/**
 * The day's sweep of every open request's due date (task 251.1; FR-228 behaviour 3; row (3)), at the deadline notices'
 * own hour, so a monitor's due date is told when a period's is.
 */
export const MONITOR_REQUEST_DEADLINE_SWEEP = 'monitor.request_deadline_sweep';

export const MONITOR_REQUEST_DEADLINE_SLOT = { at: '07:00', timezone: MONITOR_DAY_TIMEZONE } as const;

/** How long after a reminder another about the same request is refused (task 251.2; OQ-13; row (4)): a day. */
export const MONITOR_REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;

/** The longest note a reminder carries (row (4)), task 50.3's bound and task 67.9's precedent. */
export const MONITOR_REMINDER_NOTE_MAX = 500;
