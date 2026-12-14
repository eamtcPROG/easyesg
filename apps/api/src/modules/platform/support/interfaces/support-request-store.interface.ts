import type { Locale } from '@easyesg/i18n';
import type {
  AttachmentJudgement,
  SupportAttachment,
  SupportAttachmentRecorded,
} from '../models/support-attachment.model';
import type { SupportRequest, SupportRequestContext, SupportSender, SupportTopic } from '../models/support-request.model';
import type {
  AnsweredRequest,
  SupportRequestStatus,
} from '../models/support-request-status.model';

export const SUPPORT_REQUEST_STORE = Symbol('SUPPORT_REQUEST_STORE');

/** A request to record, its sender already resolved, and the window it spends. */
export interface SupportRequestSubmission {
  readonly throttleKey: string;
  readonly now: Date;
  readonly sender: SupportSender;
  readonly topic: SupportTopic;
  readonly question: string;
  readonly replyLocale: Locale;
  /** The module a member named, already checked against the registered taxonomy (task 69.5). */
  readonly moduleKey: string | null;
  /** What travels with it (task 236), its report already read as the bound organization's. */
  readonly context: SupportRequestContext;
  /** A member's files (task 237), in the order they were attached, each object already stored; empty for none. */
  readonly attachments: readonly SupportAttachmentRecorded[];
}

/** A file as support's link serves it (task 237): what it is called and is, and whether it may be served at all. */
export type AttachmentToServe = Pick<SupportAttachment, 'name' | 'kind' | 'verdict'>;

/**
 * `identity.support_request` (task 77; `1793577600000-support-request.ts`). The request tier resolves a signed-in
 * sender, records a request and answers whether a reference is on record; the worker reads one to mail it and purges
 * the old. Since task 239 an operator marks its status, the one update a row takes (`1795305600000-support-request-status.ts`).
 */
export interface SupportRequestStore {
  /**
   * A signed-in reader as the request names them — the account's name (UX-137's display name) and address, and the
   * active organization's name where the session acts for one — or `null` where the account is gone.
   */
  senderOf(query: { readonly accountId: string; readonly organizationId: string | null }): Promise<SupportSender | null>;

  /**
   * Spends one attempt of the sender's window and, if it is admitted, records the request and the two outbox events that
   * mail it — to support, and since task 236 the sender's copy — one transaction, so a request is never recorded without
   * its mail. With files (task 237) it writes the scan's one event instead, and the scan writes the mails'. Answers the
   * reference, or `null`
   * where the window refused it, in which case nothing was recorded and no attempt was spent.
   */
  submit(submission: SupportRequestSubmission): Promise<{ readonly reference: string } | null>;

  /** One request by its id, its files in order, as the worker scans and mails it; `null` once purged. */
  read(query: { readonly id: string }): Promise<SupportRequest | null>;

  /**
   * Records one file's verdict (task 237) — only where it is still `pending`, so a redelivered job never judges a file
   * twice.
   */
  judgeAttachment(input: { readonly attachmentId: string; readonly verdict: AttachmentJudgement }): Promise<void>;

  /**
   * Writes the two mails' outbox events for a request whose files are all judged (task 237; row (1)), once each — keyed
   * as a request without files keys them, so a redelivered scan queues nothing twice.
   */
  releaseMails(input: { readonly requestId: string }): Promise<void>;

  /** One file as support's link serves it, or `null` where none is on record. */
  attachmentToServe(query: { readonly attachmentId: string }): Promise<AttachmentToServe | null>;

  /**
   * The files of every request the purge will delete whose objects may still be stored — clean, or never judged — so
   * the purge deletes the objects before the rows that name them (task 237; row (7)).
   */
  storedAttachmentsOlderThan(input: { readonly asOf: Date; readonly months: number }): Promise<readonly string[]>;

  isOnRecord(query: { readonly reference: string }): Promise<boolean>;

  /** Deletes every request sent more than `months` calendar months before `asOf`, and answers how many. */
  purgeOlderThan(input: { readonly asOf: Date; readonly months: number }): Promise<number>;

  /**
   * An account's requests on record (task 239; §12.5.6's task-239 row (4)), newest first, at most `limit`, each with its
   * question for its title — and how many there are.
   */
  ofAccount(query: { readonly accountId: string; readonly limit: number }): Promise<{
    readonly total: number;
    readonly requests: readonly StoredStanding[];
  }>;

  /** A-22's page (row (5)), newest first, filtered by status where one is given. */
  consolePage(query: {
    readonly status: SupportRequestStatus | null;
    readonly skip: number;
    readonly take: number;
  }): Promise<{ readonly requests: readonly StoredConsoleRequest[]; readonly matched: number; readonly total: number }>;

  /**
   * Sets one request's status under its row's lock (row (1), (2)): the first mark to `answered` writes its first answer,
   * which no later mark moves. Answers `unknown` where no request has the id, `unchanged` where it has the status already
   * — nothing written in either — and otherwise `marked`.
   */
  mark(command: { readonly id: string; readonly status: SupportRequestStatus }): Promise<MarkOutcome>;

  /** Every request first answered at or after `since`, with its sending — the median's sample (row (3)). */
  answeredSince(query: { readonly since: Date }): Promise<readonly AnsweredRequest[]>;
}

/** A request as its sender's list reads it from the row: its question, which the use case makes a title. */
export interface StoredStanding {
  readonly reference: string;
  readonly question: string;
  readonly status: SupportRequestStatus;
  readonly changedAt: Date;
}

/** A request as A-22 reads it from the row. */
export interface StoredConsoleRequest extends StoredStanding {
  readonly id: string;
  readonly topic: SupportTopic;
  readonly senderName: string;
  readonly organizationName: string | null;
  readonly sentAt: Date;
  readonly sentSignedIn: boolean;
}

/** What `mark` did. Internal to the store and the use case that reads it. */
export const MARK_OUTCOME = { MARKED: 'marked', UNCHANGED: 'unchanged', UNKNOWN: 'unknown' } as const;

export type MarkOutcome = (typeof MARK_OUTCOME)[keyof typeof MARK_OUTCOME];
