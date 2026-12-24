import { createHash } from 'node:crypto';
import { emailIdentityKey } from '@api/modules/identity/account/domain/email-address';

/**
 * What the system audit log records, and how a subject is pseudonymised (FR-81; task 28.4).
 *
 * The module that owns the log owns the vocabulary written into it and the operation that derives
 * a subject — CLAUDE.md's rule, and here it is load-bearing rather than tidy: the grouping
 * `subject` exists for only works if every writer hashes the same way, and a second copy of the
 * hashing would be locally correct and globally useless.
 */

/**
 * **The `action` column's closed vocabulary.** An `as const` with its union derived, like every
 * other in this codebase — the migration's `action text` carries no CHECK, so this object is the
 * only place the spelling is true, and a typo would be written happily and found by nobody.
 *
 * Dotted and past-tense: the row states what happened, not what was attempted. FR-81's five event
 * classes — version rollouts, content publications, migration runs, factor-set updates and
 * administrator account changes — arrive with task 67's screens and extend this object; **the
 * account changes arrived with task 67.4**, and version rollouts, content publications, migration runs
 * and factor-set updates join with A-03, A-04 and A-05.
 *
 * Most of task 67.4's members are written by `AuditInterceptor` under the action a route declares
 * with `@AuditAction`; `ADMIN_INVITATION_ACCEPTED` and `ADMIN_ACCOUNT_PROVISIONED` are written by
 * their use case and the provisioning CLI, because no session-bearing request carries them
 * (§12.5.6's task-67.4 row).
 */
export const AUDIT_ACTION = {
  /** UC-68 completed: credential and second factor both answered, a session issued. */
  ADMIN_SIGN_IN_SUCCEEDED: 'admin.sign_in.succeeded',
  /**
   * The credential step refused — a wrong password, or an address matching no admin account. One
   * action for both, mirroring `AdminCredentialInvalidError`: the log must not distinguish what
   * NFR-64 keeps uniform on the wire, or it becomes the oracle the uniform response prevents.
   */
  ADMIN_SIGN_IN_CREDENTIAL_REFUSED: 'admin.sign_in.credential_refused',
  /** The credential was right and the second factor was not (FR-75 makes it mandatory). */
  ADMIN_SIGN_IN_FACTOR_REFUSED: 'admin.sign_in.factor_refused',
  /** Refused before anything was verified, because the account is locked (§12.5.6). */
  ADMIN_SIGN_IN_BLOCKED: 'admin.sign_in.blocked',
  /** Refused before anything was verified, because the window is spent (§12.5.6). */
  ADMIN_SIGN_IN_THROTTLED: 'admin.sign_in.throttled',
  /**
   * A sign-in with the password and a recovery code (task 144): the code spent, any lock released, a
   * session issued. Written by its use case, since the request carries no session.
   */
  ADMIN_SIGN_IN_RECOVERED: 'admin.sign_in.recovered',
  /**
   * A recovery sign-in refused — one action for an unknown address, a wrong or spent code and a wrong
   * password, because the wire keeps them one answer and the log must not become the oracle it prevents.
   */
  ADMIN_SIGN_IN_RECOVERY_REFUSED: 'admin.sign_in.recovery_refused',
  /** A Platform Administrator invited an operator (UC-87); the target is the invitation. */
  ADMIN_INVITATION_ISSUED: 'admin.invitation.issued',
  /** The invitation's link was replaced and sent again; the old link stopped working. */
  ADMIN_INVITATION_RESENT: 'admin.invitation.resent',
  /** The invitation was withdrawn before anyone accepted it. */
  ADMIN_INVITATION_REVOKED: 'admin.invitation.revoked',
  /** The invitee set a password and confirmed a second factor; the actor is the account created. */
  ADMIN_INVITATION_ACCEPTED: 'admin.invitation.accepted',
  /** The account was suspended and its sessions ended; reversible. */
  ADMIN_ACCOUNT_SUSPENDED: 'admin.account.suspended',
  ADMIN_ACCOUNT_REACTIVATED: 'admin.account.reactivated',
  /** The account's access was removed, finally; its entries stay attributed to it. */
  ADMIN_ACCOUNT_REMOVED: 'admin.account.removed',
  /** A lockout was released — from A-08 by an operator, or by the provisioning CLI with no actor. */
  ADMIN_ACCOUNT_LOCKOUT_RELEASED: 'admin.account.lockout_released',
  /** An account created by the provisioning CLI, which is the bootstrap and has no actor. */
  ADMIN_ACCOUNT_PROVISIONED: 'admin.account.provisioned',
  /** An operator changed their own password on A-19 (task 144); the target is their own account. */
  ADMIN_PASSWORD_CHANGED: 'admin.password.changed',
  /** A new second factor was staged beside the one in force, waiting for its confirming code. */
  ADMIN_FACTOR_REENROLMENT_STARTED: 'admin.factor.reenrolment_started',
  /** The staged factor was confirmed and is now the one in force. */
  ADMIN_FACTOR_REENROLLED: 'admin.factor.reenrolled',
  /** A set of recovery codes was issued, replacing any set before it. */
  ADMIN_RECOVERY_CODES_ISSUED: 'admin.recovery_codes.issued',
  /**
   * A Platform Administrator asked an organization for read-only support access (task 67.9; UC-85); the
   * target is the request. The organization's answer is not here: it is a tenant member's act, recorded in
   * the support access log beside the request.
   */
  ADMIN_SUPPORT_ACCESS_REQUESTED: 'admin.support_access.requested',
  /** A Platform Administrator ended a running support-access grant early; the target is the request. */
  ADMIN_SUPPORT_ACCESS_ENDED: 'admin.support_access.ended',
  /**
   * A Platform Administrator saved a social provider's client id, issuer or redirect addresses (task 67.11; UC-70)
   * — its registration, the first time. The target is the configuration version put in force, which names the
   * provider.
   */
  ADMIN_IDENTITY_PROVIDER_CONFIGURED: 'admin.identity_provider.configured',
  /** A provider was enabled: offered for sign-in, registration and linking from the next request. */
  ADMIN_IDENTITY_PROVIDER_ENABLED: 'admin.identity_provider.enabled',
  /** A provider was disabled: no new sign-in, registration or link through it (BR-ID-6). */
  ADMIN_IDENTITY_PROVIDER_DISABLED: 'admin.identity_provider.disabled',
  /**
   * A Platform Administrator published a notification category's channels and classification (task 67.10; UC-176). The
   * target is the configuration version put in force, which names the category.
   */
  ADMIN_NOTIFICATION_CATEGORY_PUBLISHED: 'admin.notification_category.published',
  /** A category's previous behaviour was put back — UX-123's one-step revert, itself a publication (task 67.10). */
  ADMIN_NOTIFICATION_CATEGORY_REVERTED: 'admin.notification_category.reverted',
  /**
   * A Platform Administrator read a person's phone on A-02's record (task 167; §12.5.6's task-167 row), to reach them
   * about their account (FR-9). The target is the person's account, which A-08's log names by its address.
   */
  ADMIN_MEMBER_PHONE_DISCLOSED: 'admin.member_phone.disclosed',
  /**
   * A Platform Administrator saved the platform operator the legal documents name — its registered name, IDNO,
   * registered address and data-protection contact (task 75; FR-205). The target is the configuration version put in
   * force.
   */
  ADMIN_LEGAL_CONTROLLER_PUBLISHED: 'admin.legal_controller.published',
  /**
   * A Platform Administrator released a tenant account FR-4's lockout had locked, on A-02's record (task 67.12;
   * FR-209). The target is the person's account, named by its address; the row carries the reason the operator gave.
   */
  ADMIN_MEMBER_LOCKOUT_RELEASED: 'admin.member_lockout.released',
  /**
   * A Platform Administrator changed which console roles another administrator holds, on A-08 (task 67.13; FR-80
   * behaviour 10). The target is that account.
   */
  ADMIN_ACCOUNT_CONSOLE_ROLES_CHANGED: 'admin.account.console_roles_changed',
  /** A-03's draft of an item saved (task 67.5; FR-61). The target is the draft's version. */
  ADMIN_CONTENT_DRAFT_SAVED: 'admin.content.draft_saved',
  /** A-03's draft sent to review (task 67.5; FR-62). The target is the draft's version. */
  ADMIN_CONTENT_DRAFT_SUBMITTED: 'admin.content.draft_submitted',
  /** A-03's draft dropped unpublished (task 67.5). The target is the draft's version, which no longer exists. */
  ADMIN_CONTENT_DRAFT_DISCARDED: 'admin.content.draft_discarded',
  /** A reviewed content set published with its sign-off (task 67.5; FR-62, FR-81). The target is the publication. */
  ADMIN_CONTENT_PUBLISHED: 'admin.content.published',
  /** One item's previous version put back in force (task 67.5; NFR-85). The target is the version put back. */
  ADMIN_CONTENT_REVERTED: 'admin.content.reverted',
  /** Which built locales are offered, changed on A-03 (task 67.5; FR-63). The target is the registration's version. */
  ADMIN_LOCALE_REGISTRATION_PUBLISHED: 'admin.locale_registration.published',
  /** A committed taxonomy version registered on A-04 (task 67.21; 182/52's first action). The target is its publication. */
  ADMIN_TAXONOMY_VERSION_REGISTERED: 'admin.taxonomy.version_registered',
  /** A pair's mapping and determination published on A-04 (task 67.21; FR-67). The target is the mapping's version. */
  ADMIN_TAXONOMY_MAPPING_PUBLISHED: 'admin.taxonomy.mapping_published',
  /** The adoption schedule changed on A-04 (task 67.21; 182/52's second action). The target is the window's version. */
  ADMIN_TAXONOMY_ADOPTION_CHANGED: 'admin.taxonomy.adoption_changed',
  /** A taxonomy migration run started on A-04 (task 67.23; UC-78). The target is the run. */
  ADMIN_TAXONOMY_MIGRATION_RUN_STARTED: 'admin.taxonomy.migration_run_started',
  /** A run's failed reports queued again on A-04 (task 67.23). The target is the run. */
  ADMIN_TAXONOMY_MIGRATION_RUN_RETRIED: 'admin.taxonomy.migration_run_retried',
  /** A run reverted on A-04 (task 67.23; FR-69). The target is the run. */
  ADMIN_TAXONOMY_MIGRATION_RUN_REVERTED: 'admin.taxonomy.migration_run_reverted',
  /** A factor set, the applicability thresholds or the validation rule set published on A-05 (task 67.8). The target is the version. */
  ADMIN_RULES_PUBLISHED: 'admin.rules.published',
  /** One of the three saved as its draft on A-05 (task 295; FR-71). The target is the draft's version. */
  ADMIN_RULES_DRAFT_SAVED: 'admin.rules.draft_saved',
  /** One of the three's draft given up on A-05 (task 295). The target is the draft's version, which no longer exists. */
  ADMIN_RULES_DRAFT_DISCARDED: 'admin.rules.draft_discarded',
  /** One of the three put back to the revision before it on A-05 (task 295; NFR-85). The target is the version put back. */
  ADMIN_RULES_REVERTED: 'admin.rules.reverted',
  /** A-06's metrics exported as a CSV (task 69; FR-81 behaviour 3; 182/56) — a read, recorded by its service. No target. */
  ADMIN_METRICS_EXPORTED: 'admin.metrics.exported',
  /** A search chosen for S-32's *Others searched for* on A-23 (task 232). The target is the chip. */
  ADMIN_HELP_SEARCH_CHIP_CHOSEN: 'admin.help_search.chip_chosen',
  /** A chip taken off S-32 on A-23 (task 232). The target is the chip. */
  ADMIN_HELP_SEARCH_CHIP_REMOVED: 'admin.help_search.chip_removed',
  /**
   * A Platform Administrator published the platform's status on A-24 — its state, message and maintenance window, which
   * S-32 reports (task 233; §12.5.6's task-233 row (6)). The target is the configuration version put in force.
   */
  ADMIN_PLATFORM_STATUS_PUBLISHED: 'admin.platform_status.published',
  /**
   * A Platform Administrator set a request to support open, answered or closed on A-22, which the sender's S-34 shows
   * and S-34's median reply time is measured to (task 239; §12.5.6's task-239 row (1)). The target is the request.
   */
  ADMIN_SUPPORT_REQUEST_MARKED: 'admin.support_request.marked',

  /**
   * A-22's record of a data-subject request, written or corrected (task 196). The target is the record's id — who wrote
   * it is this row's to say, and the record itself names no one.
   */
  ADMIN_DATA_SUBJECT_REQUEST_RECORDED: 'admin.data_subject_request.recorded',
  /**
   * The account data of a ticket's sender erased from A-22, and the request recorded (task 197). The target is the
   * record's id: the account is gone, and a row naming it would be the one new trace an erasure left.
   */
  ADMIN_ACCOUNT_DATA_ERASED: 'admin.account_data.erased',
  /**
   * The data of a ticket's sender exported from A-22, and the request recorded (task 198). The target is the record's id,
   * for the erasure's reason: the record names the ticket, and neither row names the person.
   */
  ADMIN_MEMBER_DATA_EXPORTED: 'admin.member_data.exported',
} as const;

export type AuditAction = (typeof AUDIT_ACTION)[keyof typeof AUDIT_ACTION];

/** Narrows a stored or requested value — A-08's filter and the log reader both read through this. */
export const isAuditAction = (value: unknown): value is AuditAction =>
  typeof value === 'string' && (Object.values(AUDIT_ACTION) as readonly string[]).includes(value);

/**
 * The pseudonymous subject for an identifier a caller presented.
 *
 * **SHA-256 over `emailIdentityKey`'s normalisation**, so the log agrees with the credential lookup
 * about what one address is: an attempt as `Ana@Example.md` groups with one as `ana@example.md`,
 * which is the whole point of recording a subject rather than a hash of whatever was typed.
 *
 * SHA-256 rather than Argon2id for `recovery-code.ts`'s reason inverted: this is not a secret being
 * verified but an identifier being grouped, so the cost of a slow hash would buy nothing and would
 * be paid on every refused sign-in. It is deliberately *not* a defence against someone who holds
 * the table and guesses addresses — the address space is small and a digest cannot fix that. What
 * it buys is that the column holds no address, so the table has nothing to erase and no operator
 * reading it is handed one.
 */
export const auditSubject = (identifier: string): Buffer =>
  createHash('sha256').update(emailIdentityKey(identifier), 'utf8').digest();
