import type { Locale } from '@easyesg/i18n';
import type { MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import type { SupportAttachment } from './support-attachment.model';

/**
 * What a request is about — the help centre prototype's six, which decide only who at support reads it first (task 77;
 * `architecture.md` §12.5.6's task-77 row (3)). Mirrored by `support_request_topic_known`, the database's own copy, and
 * by `@easyesg/contracts`' `SUPPORT_TOPIC`, held to the wire.
 */
export const SUPPORT_TOPIC = {
  /** A figure, or a question about a module. */
  REPORTING: 'reporting',
  /** A finding that will not clear. */
  FINDINGS: 'findings',
  EXPORTS: 'exports',
  /** Users and access. */
  ACCESS: 'access',
  /** Invoices and the plan. */
  BILLING: 'billing',
  OTHER: 'other',
} as const;

export type SupportTopic = (typeof SUPPORT_TOPIC)[keyof typeof SUPPORT_TOPIC];

const TOPICS: readonly string[] = Object.values(SUPPORT_TOPIC);

/** Whether an unvalidated value — a stored column — is one of the six. Beside the vocabulary it narrows to. */
export const isSupportTopic = (value: unknown): value is SupportTopic => typeof value === 'string' && TOPICS.includes(value);

/** Who sent a request: the signed-in account's name and address, or what a visitor gave. */
export interface SupportSender {
  readonly accountId: string | null;
  readonly name: string;
  readonly email: string;
  /** The active organization's name as it was called when the request was sent — a visitor has none. */
  readonly organizationName: string | null;
}

/**
 * A report as a member's request names it, as it was when sent (task 236; `architecture.md` §12.5.6's task-236 row (2),
 * (3)) — `REPORT_CONTEXTS`' answer, kept on the request so the mail and a later reading say what the sender saw.
 */
export interface SupportReportNamed {
  readonly reportId: string;
  readonly entityName: string;
  readonly fiscalYear: number;
  readonly taxonomyVersion: string;
  /** The factor set's label — the latest run's, else in force — or `null` where none was readable. */
  readonly factorSet: string | null;
}

/** What travels with a request beside the question (task 236): shown before sending, recorded, printed in both mails. */
export interface SupportRequestContext {
  /** The report a member named, or `null` — a visitor names none. */
  readonly report: SupportReportNamed | null;
  /** The member's role in the active organization, or `null` for a visitor or a reader of no organization. */
  readonly role: MembershipRole | null;
  /** The interface's language — the request's negotiated locale; `null` only on a request recorded before task 236. */
  readonly interfaceLocale: Locale | null;
  /** The browser as its name, major version and system (`Chrome 141 · Windows`), as `apps/web` summarised it. */
  readonly browser: string | null;
  /**
   * Whether the sender let support read the report for 24 hours as they sent it (task 238; §12.5.6's task-238 row (6)) —
   * what travelled with it, so the mail can say so. The grant itself is `platform/support-access`'s.
   */
  readonly grantsSupportAccess: boolean;
}

/** A request as the worker mails it. */
export interface SupportRequest {
  readonly id: string;
  readonly reference: string;
  readonly sender: SupportSender;
  readonly topic: SupportTopic;
  readonly question: string;
  readonly replyLocale: Locale;
  /** The module a member named, `B1` … `C9`, or `null` (task 69.5). */
  readonly moduleKey: string | null;
  readonly context: SupportRequestContext;
  /** A member's files, in the order attached, each with its verdict (task 237); empty for none. */
  readonly attachments: readonly SupportAttachment[];
}
