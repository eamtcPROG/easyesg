import type { components } from './generated/v1';
import type { SameSet } from './same-set';

/**
 * What a data subject asked for, consumer side (task 196; FR-207; A-22's *Data requests*) — the mirror of `apps/api`'s
 * `DATA_SUBJECT_REQUEST_KIND`, which the form offers and the list words. Held to both places the wire carries it, so a
 * kind the api gains and this file lacks fails `pnpm typecheck` here.
 */
export const DATA_SUBJECT_REQUEST_KIND = {
  ACCESS: 'access',
  RECTIFICATION: 'rectification',
  ERASURE: 'erasure',
  PORTABILITY: 'portability',
} as const;

export type DataSubjectRequestKind = (typeof DATA_SUBJECT_REQUEST_KIND)[keyof typeof DATA_SUBJECT_REQUEST_KIND];

const KINDS: readonly string[] = Object.values(DATA_SUBJECT_REQUEST_KIND);

/** Whether an unvalidated value — the form's field before one is chosen — is one of the four. */
export const isDataSubjectRequestKind = (value: unknown): value is DataSubjectRequestKind =>
  typeof value === 'string' && KINDS.includes(value);

export const DATA_SUBJECT_REQUEST_KIND_MIRRORS_WIRE: SameSet<
  DataSubjectRequestKind,
  components['schemas']['DataSubjectRequestDto']['kind']
> = true;

export const DATA_SUBJECT_REQUEST_KIND_MIRRORS_BODY: SameSet<
  DataSubjectRequestKind,
  components['schemas']['RecordDataSubjectRequestDto']['kind']
> = true;

/**
 * The personal data a request is carried out on, or kept from one (task 196) — the mirror of the api's
 * `PERSONAL_DATA_CATEGORY`, in its order, which is the order the form lists them in. Held to every list the wire
 * carries, an erasure's preview among them (task 197).
 */
export const PERSONAL_DATA_CATEGORY = {
  PROFILE: 'profile',
  MEMBERSHIPS: 'memberships',
  SESSIONS: 'sessions',
  PREFERENCES: 'preferences',
  NOTIFICATIONS: 'notifications',
  CONSENTS: 'consents',
  SUPPORT_REQUESTS: 'support_requests',
  REPORT_CONTENT: 'report_content',
  CALCULATOR_INPUTS: 'calculator_inputs',
  EXPORTS: 'exports',
  CHANGE_HISTORY: 'change_history',
  ACCESS_RECORDS: 'access_records',
  SYSTEM_AUDIT: 'system_audit',
  FISCAL_RECORDS: 'fiscal_records',
} as const;

export type PersonalDataCategory = (typeof PERSONAL_DATA_CATEGORY)[keyof typeof PERSONAL_DATA_CATEGORY];

export const PERSONAL_DATA_CATEGORY_MIRRORS_WIRE: SameSet<
  PersonalDataCategory,
  components['schemas']['DataSubjectRequestDto']['categories' | 'retained'][number]
> = true;

export const PERSONAL_DATA_CATEGORY_MIRRORS_BODY: SameSet<
  PersonalDataCategory,
  components['schemas']['RecordDataSubjectRequestDto']['categories' | 'retained'][number]
> = true;

export const PERSONAL_DATA_CATEGORY_MIRRORS_ERASURE: SameSet<
  PersonalDataCategory,
  components['schemas']['RequesterErasurePreviewDto']['erases' | 'keeps'][number]
> = true;
