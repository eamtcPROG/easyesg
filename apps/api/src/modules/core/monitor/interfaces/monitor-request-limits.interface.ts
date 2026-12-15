/**
 * The two limits on adding a client, as configuration holds them (§12.5.6's task-245 row (3), (4)). Each answers null
 * where its artefact is absent or unreadable, and the request then fails closed.
 */
export interface MonitorRequestLimits {
  /** The throttle's window in milliseconds. */
  windowMs(): number | null;

  /** The invitation emails one monitoring organization may send per day. */
  invitationsPerDay(): number | null;
}

export const MONITOR_REQUEST_LIMITS = Symbol('MONITOR_REQUEST_LIMITS');
