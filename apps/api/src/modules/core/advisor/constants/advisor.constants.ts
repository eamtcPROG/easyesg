/**
 * The advisor module's names (task 116).
 */

/** The night's expiry of advisor relationships past their last day (FR-203; task 116.3). */
export const RELATIONSHIP_EXPIRY = 'advisor.relationship_expiry';

/**
 * A change of a relationship made on the request tier, written on the act's own transaction for the worker to tell
 * each side its notice (task 121.1; FR-203). Its payload is `RelationshipChange`; its job id, the row's key, is what
 * makes each change its own notice.
 */
export const RELATIONSHIP_CHANGED = 'advisor.relationship_changed';

/**
 * 00:05 in Chișinău: five minutes after the midnight on which a grant dated in Chișinău's zone ends, and clear of the
 * other nightly jobs (03:00 … 07:00). A grant dated in another zone is expired at the next run after its own midnight;
 * the entry check refuses it from that midnight either way (182/142).
 */
export const RELATIONSHIP_EXPIRY_SLOT = { at: '00:05', timezone: 'Europe/Chisinau' } as const;

/**
 * The request throttle per firm and client (182/146), held in configuration: `{ windowHours }`, measured from the
 * latest relationship the firm created for that client whatever became of it (§12.5.6's task-116 row (4)).
 */
export const ADVISOR_REQUEST_THROTTLE_CONFIG_KIND = 'advisor_request_throttle';
export const ADVISOR_REQUEST_THROTTLE_CONFIG_SCOPE = 'global';

/**
 * How long an access code lives (182/145; §12.5.6's task-119 row (2)), held in configuration: `{ lifetimeHours }`, 168
 * as seeded. The generation reads it; a code carries its own end, so a later publication moves no code already given.
 */
export const ADVISOR_ACCESS_CODE_LIFETIME_CONFIG_KIND = 'advisor_access_code_lifetime';
export const ADVISOR_ACCESS_CODE_LIFETIME_CONFIG_SCOPE = 'global';

/**
 * The plan's ceiling on a firm's roster (182/149), counted over `pending` and `active` relationships by the request
 * itself and passed to the entitlement port as `held`, in the shape task 142 gave seats. Catalogue data, named here as
 * `org.seats.max` is named in its seam's module.
 */
export const CLIENT_QUOTA_ENTITLEMENT_KEY = 'org.clients.max';

/**
 * The board's two keys (FR-202; §12.5.6's task-118 row, *the two board keys*): reading S-42, and exporting it. Asked
 * through the entitlement port at the routes, which admits every key until task 120 sets the advisor plan's.
 */
export const BOARD_ENTITLEMENT_KEY = 'advisor.board';
export const BOARD_EXPORT_ENTITLEMENT_KEY = 'advisor.board.export';
