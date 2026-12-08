/**
 * The notification port (AD-11, FR-157).
 *
 * FR-157 is emphatic that there is ONE channel-agnostic mechanism: no module gets its
 * own mailer. A notification is a first-class record with N delivery records, so one
 * notice to two people on two channels stays one notification (FR-160).
 */

/**
 * The notification categories, one member per notice some code raises (task 49.1; `architecture.md`
 * §12.5.6's task-49.1 row).
 *
 * **A member arrives with its producer, never ahead of it** — FR-173's own reasoning: a category cannot
 * exist unless code raises it, so a key here with no caller is a notice nothing sends, and S-27 would draw a
 * preference over it. Each member's behaviour — channels, classification — is its own
 * `notification_category` artefact in the configuration store, scoped by this key; its wording is the
 * message catalogue's, resolved by the same key (OQ-43). Declared here, beside the command that carries it,
 * because the producers sit in other contexts and `contracts/` is the one surface they share.
 */
export const NOTIFICATION_CATEGORY = {
  /** FR-3's confirmation link (task 19). */
  EMAIL_VERIFICATION: 'identity.email_verification',
  /** FR-6's reset link (task 21), and its first-password wording for an account holding none (task 155). */
  PASSWORD_RESET: 'identity.password_reset',
  /** FR-11's invitation to an organization (task 26.1). */
  INVITATION: 'identity.invitation',
  /** An operator's invitation to the console (task 67.4). */
  ADMIN_INVITATION: 'platform.admin_invitation',
  /**
   * UC-175's manual reminder about an open report (task 50.3) — the first category a producer raises through
   * `raise()`, and the first that travels in-app. **Optional**, so not among the mandatory set below.
   */
  MANUAL_REMINDER: 'reporting.manual_reminder',
  /**
   * FR-166's report-update notice (task 37.3) — **one category for its three halves** (182/136): a replaced factor set
   * (37.3, which registers it), a version migration (67.7) and a threshold change (67.8). **Optional**, in-app and
   * email, so not among the mandatory set below.
   */
  REPORT_UPDATE: 'reporting.report_update',
  /**
   * FR-164's outstanding-report notice (task 51.2): an open report's outstanding fields, by module, to the members with
   * edit access, re-raised every repeat interval while anything is outstanding. **Optional**, in-app and email.
   */
  OUTSTANDING_REPORT: 'reporting.outstanding_report',
  /**
   * FR-165's deadline notice (task 51.2): a period's due date, the days remaining and the report's completion state, at
   * each lead time, each its own notice (182/132). **Optional**, in-app and email.
   */
  REPORT_DEADLINE: 'reporting.report_deadline',
  /**
   * An export's file is ready, or could not be produced (task 47.3; FR-49 behaviour 1, UX-46; §12.5.6's task-47 row
   * (5)): to the person who asked, raised only when the job settled more than 30 s after the request — a quicker one
   * is watched to its end on S-11. **Optional**, in-app and email; it opens S-11.
   */
  EXPORT_FINISHED: 'reporting.export_finished',
  /**
   * A reader's request to support, delivered to the platform's support address (task 77; FR-212; §12.5.6's task-77 row
   * (1)) — a platform notice to an address, in Romanian, its Reply-To the reader's. **Mandatory, an operator's and an
   * address's**: nobody can switch off support's mail, no tenant account receives it, and it goes by email.
   */
  SUPPORT_REQUEST: 'platform.support_request',
  /**
   * The sender's copy of their request to support (task 236; FR-212 behaviour 3; §12.5.6's task-236 row (6)): their
   * question, its reference and everything that travelled with it, to the address they wrote from, in their reply
   * language, its Reply-To support's — so answering it reaches support. **Mandatory and an address's**, as a
   * verification is: it confirms an action the sender has just taken, and a visitor has no account to hold it.
   */
  SUPPORT_REQUEST_COPY: 'platform.support_request_copy',
  /**
   * FR-203's notices of an advisor relationship (task 121.1; UC-211, UC-210; 182/154): **one category for its eight
   * notices** — requested, granted, changed, declined, revoked, ended, expiring and expired, a `notice` param choosing the
   * wording — to the client's Organization Administrators, the firm's Advisor Administrator, or both, as 182/154 names.
   * **Mandatory, in-app and email**: nobody may opt out of being told an outside firm asked to read, or can read, their
   * company's data (UC-211's rule, UC-168). Its lead times are the expiring notice's (182/154).
   */
  ADVISOR_RELATIONSHIP: 'advisor.relationship',
  /** A monitor's invitation to register, to an address no organization answered yet (task 245.1; §12.5.6's task-245 row (11)). */
  MONITORING_CLIENT_INVITATION: 'monitoring.client_invitation',
  /**
   * FR-228's notices of a monitoring relationship and its report requests (task 251.1; UC-233, UC-235; §12.5.6's
   * task-251 row (1)): **one category for its twelve notices**, a `notice` param choosing the wording — to the client's
   * Organization Administrators, or to the monitor's Administrators and the officers its limits let work the client.
   * **Mandatory, in-app and email**, the advisor's reasoning carried over (FR-203 behaviour 4): nobody may opt out of
   * being told an outside organization asked to read, or can read, their company's drafts.
   */
  MONITORING_RELATIONSHIP: 'monitoring.relationship',
} as const;

export type NotificationCategoryKey = (typeof NOTIFICATION_CATEGORY)[keyof typeof NOTIFICATION_CATEGORY];

const CATEGORY_KEYS: readonly string[] = Object.values(NOTIFICATION_CATEGORY);

/** Whether an unvalidated value — an outbox payload's, say — names a category. Beside the vocabulary it narrows to. */
export const isNotificationCategoryKey = (value: unknown): value is NotificationCategoryKey =>
  typeof value === 'string' && CATEGORY_KEYS.includes(value);

/**
 * The system categories nobody may turn off — declared here, in code, and not only in each category's artefact
 * (task 49.3, project owner; §12.5.6's task-49.3 row).
 *
 * **In code because an artefact can be unreadable**, and a notice whose artefact cannot be read must still know
 * whether it was mandatory. So a mandatory category's artefact classified `optional` is refused rather than
 * obeyed — no operator can make one optional — and one that is absent or malformed still sends, by email, the
 * floor. Whoever adds a category decides here whether it belongs: FR-163 names security, account, invoice
 * delivery, payment failure and service restriction as the kinds a recipient may not switch off.
 */
export const MANDATORY_NOTIFICATION_CATEGORIES: ReadonlySet<NotificationCategoryKey> = new Set([
  NOTIFICATION_CATEGORY.EMAIL_VERIFICATION,
  NOTIFICATION_CATEGORY.PASSWORD_RESET,
  NOTIFICATION_CATEGORY.INVITATION,
  NOTIFICATION_CATEGORY.ADMIN_INVITATION,
  NOTIFICATION_CATEGORY.SUPPORT_REQUEST,
  NOTIFICATION_CATEGORY.SUPPORT_REQUEST_COPY,
  // FR-203 behaviour 4: transactional, so never suppressed by a preference — and in code, so no publication makes it so.
  NOTIFICATION_CATEGORY.ADVISOR_RELATIONSHIP,
  // An invitation to register (task 245.1) — transactional, as the organization invitation is.
  NOTIFICATION_CATEGORY.MONITORING_CLIENT_INVITATION,
  // FR-228 (task 251.1; OQ-13): the advisor's reasoning carried over, so no preference silences it.
  NOTIFICATION_CATEGORY.MONITORING_RELATIONSHIP,
]);

/**
 * The categories that reach console operators alone, never a tenant account — so no tenant account's preferences
 * list them (task 52.1, §12.5.6's task-52.1 row (3)). Declared beside the mandatory set for its reason: whoever adds a
 * category decides here whether a tenant account can receive it, and S-27 draws a row for every one that can.
 */
export const OPERATOR_NOTIFICATION_CATEGORIES: ReadonlySet<NotificationCategoryKey> = new Set([
  NOTIFICATION_CATEGORY.ADMIN_INVITATION,
  NOTIFICATION_CATEGORY.SUPPORT_REQUEST,
]);

/**
 * The notices sent to an address with a token in their link — verification, reset and both invitations (task 50.1.4) —
 * and, since task 77, the support request, sent to support's own address with none, and since task 236 its sender's
 * copy, which go by email whatever their category says, since a centre could show the link and never act on it (§12.5.6's
 * task-50.1 row (20)). **A-17 refuses to publish in-app for them** (task 67.10), so what the console shows and what the
 * delivery does cannot disagree. Declared beside the mandatory set: whoever adds a category decides here too.
 */
export const ADDRESS_NOTICE_CATEGORIES: ReadonlySet<NotificationCategoryKey> = new Set([
  NOTIFICATION_CATEGORY.EMAIL_VERIFICATION,
  NOTIFICATION_CATEGORY.PASSWORD_RESET,
  NOTIFICATION_CATEGORY.INVITATION,
  NOTIFICATION_CATEGORY.ADMIN_INVITATION,
  NOTIFICATION_CATEGORY.SUPPORT_REQUEST,
  NOTIFICATION_CATEGORY.SUPPORT_REQUEST_COPY,
  // A monitor's invitation to register (task 245.1): to an address that may hold no account at all.
  NOTIFICATION_CATEGORY.MONITORING_CLIENT_INVITATION,
]);

/**
 * The two cadences a category can keep (task 51.2; FR-173): a **repeat interval**, the days between raises of a notice
 * whose condition still holds (FR-164), and **lead times**, the days before a due date at which a notice is raised
 * (FR-165). Each is configuration in the category's artefact, published on A-17 like its channels.
 */
export const NOTIFICATION_CADENCE = {
  REPEAT_INTERVAL: 'repeat_interval',
  LEAD_TIMES: 'lead_times',
} as const;

export type NotificationCadence = (typeof NOTIFICATION_CADENCE)[keyof typeof NOTIFICATION_CADENCE];

/**
 * Which category keeps which cadence — declared in code beside the mandatory set, for its reason: **the producer that
 * reads a cadence is code**, so whether a category has one is not something a publication can change. A-17 refuses a
 * publication that drops a category's cadence or gives one to a category that keeps none (task 51.2). Whoever adds a
 * category decides here too; a category with no entry keeps no cadence.
 */
export const CADENCE_OF_CATEGORY: Readonly<Partial<Record<NotificationCategoryKey, NotificationCadence>>> = {
  [NOTIFICATION_CATEGORY.OUTSTANDING_REPORT]: NOTIFICATION_CADENCE.REPEAT_INTERVAL,
  [NOTIFICATION_CATEGORY.REPORT_DEADLINE]: NOTIFICATION_CADENCE.LEAD_TIMES,
  // The expiring notice's two lead times before a grant's last day (182/154); the other seven notices keep none.
  [NOTIFICATION_CATEGORY.ADVISOR_RELATIONSHIP]: NOTIFICATION_CADENCE.LEAD_TIMES,
  // The expiring notice's lead times before a monitor's last day (FR-219 behaviour 6); its other notices keep none.
  [NOTIFICATION_CATEGORY.MONITORING_RELATIONSHIP]: NOTIFICATION_CADENCE.LEAD_TIMES,
};

export interface RaiseNotificationCommand {
  /** Category from the configuration-held catalogue (FR-173). */
  categoryKey: NotificationCategoryKey;
  organizationId: string;
  /** Recipients by user id; language resolves per recipient, not per notification (FR-169). */
  recipientUserIds: string[];
  /**
   * What raised it. With the category and the audience it is FR-167's key: while a notice is open, raising it
   * again reaches only the recipients it names that the notice has not reached (§12.5.6's task-50.1 row (6)).
   */
  subjectRef: string;
  /**
   * The audience, named by the producer — one audience per subject when omitted. Two raises about one subject
   * that must stay two notices name two audiences; the label is never derived from who the recipients are.
   */
  recipientScope?: string;
  /** Deep link to the object that raised it (FR-162), so acting on it needs no navigation. */
  deepLink: string;
  params?: Record<string, unknown>;
}

/**
 * Withdraws the open notice for a key when its condition clears (FR-167; §12.5.6's task-50.1 rows (12), (13)) — the
 * disclosure supplied, the section declared omitted, the period locked. **Named by the raise's key**, the fields
 * `RaiseNotificationCommand` deduplicates on, never by a notice id.
 */
export interface CancelNotificationCommand {
  categoryKey: NotificationCategoryKey;
  organizationId: string;
  subjectRef: string;
  /** The audience the raise named; the same default when omitted. */
  recipientScope?: string;
}

export interface NotificationPort {
  /**
   * Raises a notice **on the caller's own request transaction** (task 49.3, P-8): it commits with the decision
   * that caused it or not at all. Dispatch happens on the worker, from the outbox, by the category's behaviour,
   * and records the notice and each delivery (task 50.1.1). The id is the outbox row's key, which a new notice
   * adopts; a raise folded into an open notice is delivered as part of that one.
   */
  raise(command: RaiseNotificationCommand): Promise<{ notificationId: string }>;

  /**
   * Cancels the key's open notice, **on the caller's own request transaction** like `raise()` (task 50.1.3): the
   * withdrawal commits with the decision that cleared the condition or not at all, and the worker applies it.
   * Nothing further is delivered for the notice, it leaves every recipient's centre, and **a raise of the same key
   * made before this cancellation opens nothing**, whichever order the two are processed in; a later raise opens a
   * new notice. An email already sent stays sent. Cancelling a key with no open notice is not an error — the
   * condition cleared either way — and it still stands against an earlier raise not yet delivered.
   */
  cancel(command: CancelNotificationCommand): Promise<void>;
}

export const NOTIFICATION_PORT = Symbol('NOTIFICATION_PORT');
