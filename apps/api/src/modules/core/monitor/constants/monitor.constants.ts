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
