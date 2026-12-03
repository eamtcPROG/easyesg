/**
 * The request throttle per firm and client, as configuration holds it (182/146; §12.5.6's task-116 row (4)).
 */
export interface AdvisorRequestThrottle {
  /** The window in milliseconds, or null where the artefact is absent or unreadable — the request then fails closed. */
  windowMs(): number | null;
}

export const ADVISOR_REQUEST_THROTTLE = Symbol('ADVISOR_REQUEST_THROTTLE');
