import type { components } from './generated/v1';
import type { SameSet } from './same-set';

/**
 * What a request to support is about, consumer side (task 77; FR-212; S-34) — the mirror of `apps/api`'s
 * `SUPPORT_TOPIC`, which the api derives its contract enum from and may not import from here (`membership.ts`'s
 * reason). **What it adds over the generated union is the runtime value**: S-34 draws one choice per member and words
 * each by it. Held to the generated enum at compile time, so a topic the api gains and this file lacks fails
 * `pnpm typecheck` here.
 */
export const SUPPORT_TOPIC = {
  REPORTING: 'reporting',
  FINDINGS: 'findings',
  EXPORTS: 'exports',
  ACCESS: 'access',
  BILLING: 'billing',
  OTHER: 'other',
} as const;

export type SupportTopic = (typeof SUPPORT_TOPIC)[keyof typeof SUPPORT_TOPIC];

const TOPICS: readonly string[] = Object.values(SUPPORT_TOPIC);

/** Whether an unvalidated value — a form's field, say — is one of the six. Beside the vocabulary it narrows to. */
export const isSupportTopic = (value: unknown): value is SupportTopic => typeof value === 'string' && TOPICS.includes(value);

export const SUPPORT_TOPIC_MIRRORS_WIRE: SameSet<
  SupportTopic,
  components['schemas']['SubmitSupportRequestDto']['topic']
> = true;

/**
 * Where a request to support stands (task 239; FR-212; S-34, A-22) — the mirror of `apps/api`'s `SUPPORT_REQUEST_STATUS`,
 * an operator's to set on A-22, any to any. S-34 words each and draws its colour beside it; A-22 offers each as a mark.
 * Held to both places the wire carries it, so a status the api gains and this file lacks fails `pnpm typecheck` here.
 */
export const SUPPORT_REQUEST_STATUS = {
  OPEN: 'open',
  ANSWERED: 'answered',
  CLOSED: 'closed',
} as const;

export type SupportRequestStatus = (typeof SUPPORT_REQUEST_STATUS)[keyof typeof SUPPORT_REQUEST_STATUS];

const STATUSES: readonly string[] = Object.values(SUPPORT_REQUEST_STATUS);

/** Whether an unvalidated value — a search parameter — is one of the three. Beside the vocabulary it narrows to. */
export const isSupportRequestStatus = (value: unknown): value is SupportRequestStatus =>
  typeof value === 'string' && STATUSES.includes(value);

/**
 * The statuses a request may be marked with from where it stands — every other one, since any moves to any, in the
 * vocabulary's order. Beside the vocabulary rather than with A-22, its reader (Stage 4's close review).
 */
export const marksFrom = (status: SupportRequestStatus): readonly SupportRequestStatus[] =>
  Object.values(SUPPORT_REQUEST_STATUS).filter((other) => other !== status);

export const SUPPORT_REQUEST_STATUS_MIRRORS_WIRE: SameSet<
  SupportRequestStatus,
  components['schemas']['SupportRequestStandingDto']['status']
> = true;

export const SUPPORT_REQUEST_STATUS_MIRRORS_MARK: SameSet<
  SupportRequestStatus,
  components['schemas']['MarkSupportRequestDto']['status']
> = true;
