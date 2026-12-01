import type { components } from './generated/v1';
import type { SameSet } from './same-set';

/**
 * A-03's vocabularies (task 67.5) — the api's `CONTENT_KIND` and `CONTENT_DRAFT_STATE`, mirrored for the console, each
 * held to the generated contract at compile time, `ADMIN_ROLE`'s arrangement.
 */
export const CONTENT_KIND = {
  HELP_TOPIC: 'help_topic',
  HELP_ARTICLE: 'help_article',
  PLAN_COPY: 'plan_copy',
} as const;

export type ContentKind = (typeof CONTENT_KIND)[keyof typeof CONTENT_KIND];

export const CONTENT_KIND_MIRRORS_WIRE: SameSet<ContentKind, components['schemas']['ContentItemResponseDto']['kind']> =
  true;

/** Is this unvalidated value one of the kinds? Beside the set, not retyped at each reader — A-03's address answers a string. */
export const isContentKind = (value: unknown): value is ContentKind =>
  (Object.values(CONTENT_KIND) as readonly unknown[]).includes(value);

export const CONTENT_DRAFT_STATE = {
  DRAFT: 'draft',
  IN_REVIEW: 'in_review',
} as const;

export type ContentDraftState = (typeof CONTENT_DRAFT_STATE)[keyof typeof CONTENT_DRAFT_STATE];

export const CONTENT_DRAFT_STATE_MIRRORS_WIRE: SameSet<
  ContentDraftState,
  components['schemas']['ContentDraftResponseDto']['state']
> = true;

/**
 * S-33's two answers to *Did this answer your question?* (task 231) — the api's `HELP_VOTE_ANSWER`, mirrored for the
 * page, which draws one button per member. Held to the generated enum at compile time.
 */
export const HELP_VOTE_ANSWER = {
  YES: 'yes',
  NO: 'no',
} as const;

export type HelpVoteAnswer = (typeof HELP_VOTE_ANSWER)[keyof typeof HELP_VOTE_ANSWER];

export const HELP_VOTE_ANSWER_MIRRORS_WIRE: SameSet<
  HelpVoteAnswer,
  components['schemas']['VoteHelpArticleDto']['answer']
> = true;
