/**
 * FR-203's notices of an advisor relationship — **one category, `advisor.relationship`, for its eight notices**
 * (task 121.1; UC-211, UC-210; 182/154). In `contracts/` beside `report-update.ts`, for its reason: the category's
 * specimen is here, and the spellings below are the catalogue's own copy of these vocabularies, in
 * `notification.advisor.relationship`, whose every message selects on `notice` and, where the reader matters, on `side`.
 */

/** Which change of the relationship the notice tells — the wording's first choice (182/141, 182/140, 182/154). */
export const RELATIONSHIP_NOTICE = {
  /** A firm asked the client for access (UC-198) — to the client's administrators. */
  REQUESTED: 'requested',
  /** The client granted it (UC-201) — to the firm's administrator. */
  GRANTED: 'granted',
  /** The client changed an active grant's scope or last day (task 119.4) — to the firm's administrator. */
  CHANGED: 'changed',
  /** The client declined the request (UC-202) — to the firm's administrator. */
  DECLINED: 'declined',
  /** The client revoked the grant (UC-203) — to the firm's administrator. */
  REVOKED: 'revoked',
  /** The firm ended the engagement or withdrew its request (FR-194) — to the client's administrators. */
  ENDED: 'ended',
  /** The grant's last day is near, at each configured lead time (UC-210 step 2) — to both. */
  EXPIRING: 'expiring',
  /** The grant ran out (UC-210 step 1) — to both. */
  EXPIRED: 'expired',
} as const;

export type RelationshipNotice = (typeof RELATIONSHIP_NOTICE)[keyof typeof RELATIONSHIP_NOTICE];

const NOTICES: readonly string[] = Object.values(RELATIONSHIP_NOTICE);

/** Whether an unvalidated value — an outbox payload's — names a notice. Beside the vocabulary it narrows to. */
export const isRelationshipNotice = (value: unknown): value is RelationshipNotice =>
  typeof value === 'string' && NOTICES.includes(value);

/**
 * Which side of the relationship the reader is: the client's administrators read the firm's name, the firm's the
 * client's. Two raises of one change — an expiry — are one notice in each organization, worded for its reader.
 */
export const RELATIONSHIP_NOTICE_SIDE = {
  CLIENT: 'client',
  FIRM: 'firm',
} as const;

export type RelationshipNoticeSide = (typeof RELATIONSHIP_NOTICE_SIDE)[keyof typeof RELATIONSHIP_NOTICE_SIDE];

/** Whether a grant names a last day — the wording's `hasLastDay` select, `lastDay` being empty where it does not. */
export const RELATIONSHIP_LAST_DAY = { YES: 'yes', NO: 'no' } as const;

export type RelationshipLastDay = (typeof RELATIONSHIP_LAST_DAY)[keyof typeof RELATIONSHIP_LAST_DAY];

/** `lastDay` where a grant names none — empty, so the wording's `hasLastDay` select never reads it. */
export const NO_LAST_DAY = '';

/**
 * What the notice carries, fixed when it is raised (§12.5.6's task-50.1 row (18)). `lastDay` is the grant's last day
 * as a legal date (NFR-34), written in each reader's language, or empty where `hasLastDay` is `no`; `daysRemaining` is
 * the expiring notice's, and 0 for every other. A type rather than an interface, so `raise()`'s parameters accept it.
 */
export type RelationshipNoticeParams = {
  readonly notice: RelationshipNotice;
  readonly side: RelationshipNoticeSide;
  readonly firmName: string;
  readonly clientName: string;
  readonly hasLastDay: RelationshipLastDay;
  readonly lastDay: { readonly calendarDate: string } | typeof NO_LAST_DAY;
  readonly daysRemaining: number;
};
