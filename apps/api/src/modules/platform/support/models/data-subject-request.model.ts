import type { LegalDate } from '@api/contracts/types/time';

/**
 * What a data subject asked for (task 196; FR-207 behaviour 1, NFR-28) — GDPR's four. The `data_subject_request_kind_known`
 * `CHECK` is the database's own copy, and `@easyesg/contracts` mirrors it, held to the wire.
 */
export const DATA_SUBJECT_REQUEST_KIND = {
  ACCESS: 'access',
  RECTIFICATION: 'rectification',
  ERASURE: 'erasure',
  PORTABILITY: 'portability',
} as const;

export type DataSubjectRequestKind = (typeof DATA_SUBJECT_REQUEST_KIND)[keyof typeof DATA_SUBJECT_REQUEST_KIND];

/**
 * The personal data a request is carried out on, or kept from one (`architecture.md` §12.5.6's task-196 row (3)): §12.5.7's
 * categories that hold a person's data, with 182/125's account data named apart. **What names no person is not here** —
 * metering, the help centre's counts and searches, and the application logs. A store added later that holds a person's
 * data joins this list, the `CHECK` and the mirror in one change.
 */
export const PERSONAL_DATA_CATEGORY = {
  /** The account's names, address, phone, job title and languages, and how it signs in. */
  PROFILE: 'profile',
  MEMBERSHIPS: 'memberships',
  /** Sessions and sign-in attempts. */
  SESSIONS: 'sessions',
  /** Notification preferences and saved help articles. */
  PREFERENCES: 'preferences',
  NOTIFICATIONS: 'notifications',
  /** The legal documents accepted and the cookie banner's answers. */
  CONSENTS: 'consents',
  SUPPORT_REQUESTS: 'support_requests',
  REPORT_CONTENT: 'report_content',
  CALCULATOR_INPUTS: 'calculator_inputs',
  EXPORTS: 'exports',
  /** The changes the person made, attributed to them (`core.field_change`). */
  CHANGE_HISTORY: 'change_history',
  /** Support's reads of an organization's reports, and a monitor's openings. */
  ACCESS_RECORDS: 'access_records',
  SYSTEM_AUDIT: 'system_audit',
  FISCAL_RECORDS: 'fiscal_records',
} as const;

export type PersonalDataCategory = (typeof PERSONAL_DATA_CATEGORY)[keyof typeof PERSONAL_DATA_CATEGORY];

/** A list of categories in the vocabulary's order, each once — how a record is stored, compared and answered. */
export const orderedCategories = (categories: readonly PersonalDataCategory[]): readonly PersonalDataCategory[] =>
  Object.values(PERSONAL_DATA_CATEGORY).filter((category) => categories.includes(category));

/** What a record states about a request carried out — everything but when it was written and what it corrects. */
export interface DataSubjectRequestFacts {
  /** The request's ticket, `SR-` and its digits (FR-212). */
  readonly reference: string;
  readonly kind: DataSubjectRequestKind;
  /** The day the ticket was sent, in Chișinău — copied from it, never asked (row (4)). */
  readonly receivedOn: LegalDate;
  readonly fulfilledOn: LegalDate;
  /** The categories disclosed, rectified, erased or exported, as the kind says. */
  readonly categories: readonly PersonalDataCategory[];
  /** The categories an erasure kept; empty for every other kind. */
  readonly retained: readonly PersonalDataCategory[];
}

/** A record as it stands in `audit.data_subject_request`, with what the rows around it say of it. */
export interface DataSubjectRequestRecord extends DataSubjectRequestFacts {
  readonly id: string;
  readonly recordedAt: Date;
  /** The record this one corrects, or `null` — for none, and for one no longer kept. */
  readonly corrects: { readonly id: string; readonly reference: string; readonly recordedAt: Date } | null;
  /** When a later record corrected this one, or `null` while it stands. */
  readonly replacedAt: Date | null;
}
