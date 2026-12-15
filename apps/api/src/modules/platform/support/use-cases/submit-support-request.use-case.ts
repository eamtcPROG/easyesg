import type { Locale } from '@easyesg/i18n';
import {
  SUPPORT_ATTACHMENTS_REFUSAL,
  SUPPORT_ATTACHMENT_MEDIA_TYPE,
  SUPPORT_ATTACHMENT_NAME_MAX_LENGTH,
  supportAttachmentKindOf,
  supportAttachmentsRefusal,
} from '@easyesg/validation';
import type { Clock } from '@api/contracts/clock.port';
import type { ObjectRemoval, ObjectStorage } from '@api/contracts/object-storage.port';
import type { ReportContexts } from '@api/contracts/report-context.port';
import type { SupportAccessGrants } from '@api/contracts/support-access-grants.port';
import {
  MEMBERSHIP_ROLE,
  type MembershipRole,
} from '@api/modules/identity/membership/models/membership.model';
import { METERED_ACTION, type MeteringStream } from '@api/contracts/metering.port';
import type { TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { TAXONOMY_STANDARD } from '@api/modules/platform/taxonomy/constants/taxonomy.constants';
import { supportAttachmentKey } from '../domain/support-attachment-key';
import { supportRequestThrottleKey } from '../domain/support-request-throttle';
import {
  SupportAccessNotAdministratorError,
  SupportAccessWithoutReportError,
  SupportAttachmentRefusedError,
  SupportAttachmentsNotAdmittedError,
  SupportAttachmentsTooLargeError,
  SupportAttachmentsTooManyError,
  SupportChannelUnavailableError,
  SupportModuleUnknownError,
  SupportReportUnknownError,
  SupportRequestThrottledError,
  SupportSenderRequiredError,
} from '../errors/support.errors';
import type { SupportChannelReader } from '../interfaces/support-channel-reader.interface';
import type { SupportRequestStore } from '../interfaces/support-request-store.interface';
import type { SupportAttachmentRecorded } from '../models/support-attachment.model';
import type { SupportReportNamed, SupportSender, SupportTopic } from '../models/support-request.model';

/** A file as it arrived with the request (task 237): the name the reader's system gave it, and its bytes. */
export interface SupportAttachmentUpload {
  readonly name: string;
  readonly body: Buffer;
}

/** A file judged admissible and about to be stored: its row, and the bytes the object will hold. */
interface AttachmentToStore {
  readonly recorded: SupportAttachmentRecorded;
  readonly body: Buffer;
}

export interface SubmitSupportRequestCommand {
  /** The signed-in reader's account — `AuthGuard`'s, never the body's — or `null` for a visitor. */
  readonly accountId: string | null;
  /** The organization the session acts for, whose name travels with the request; `null` for a visitor or none. */
  readonly organizationId: string | null;
  /** What a visitor gave. Ignored for a signed-in reader, who is never asked (UX-109). */
  readonly visitor: { readonly name?: string; readonly email?: string };
  readonly topic: SupportTopic;
  readonly question: string;
  readonly replyLocale: Locale;
  /** The module a member names, `B1` … `C9` (task 69.5). Ignored for a visitor, who is not asked. */
  readonly moduleKey: string | null;
  /** The report a member names (task 236), read as the bound organization's. Ignored for a visitor. */
  readonly reportId: string | null;
  /**
   * Whether the sender lets support read that report for 24 hours (task 238) — an Organization Administrator's, with a
   * report named. Ignored for a visitor, who names no report.
   */
  readonly grantSupportAccess: boolean;
  /** The member's role in `organizationId` — the request context's, never the body's. Ignored for a visitor. */
  readonly role: MembershipRole | null;
  /** The interface's language — the request's negotiated locale (OQ-46), every sender's (task 236). */
  readonly interfaceLocale: Locale;
  /** The browser as `apps/web` summarised it — `Chrome 141 · Windows` — or `null` where it sent none. */
  readonly browser: string | null;
  /** A member's files (task 237), in the order attached; empty for none. A visitor's are refused, not ignored. */
  readonly attachments: readonly SupportAttachmentUpload[];
}

/**
 * UC-182 (task 77; FR-212; `architecture.md` §12.5.6's task-77 row (1) … (6)): a reader's question recorded with its
 * reference, and its mail to support queued on the same transaction.
 *
 * 1. **The channel first**: with no readable support address, nothing is recorded (row (5)).
 * 2. **The sender**: a signed-in reader is the account, its name and address, and the active organization's name —
 *    never what the body says; a visitor must give a name and an address. An account gone between the guard and here
 *    is a visitor that gave nothing.
 * 3. **The window**: five in fifteen minutes per sender (row (6)), spent in the store's transaction.
 *
 * **What travels with it** (task 236; §12.5.6's task-236 row (1) … (3)): a member's report is read through
 * `REPORT_CONTEXTS` on the request's tenant transaction, so a report another organization holds is refused as unknown
 * before anything is recorded — and a member of no organization has none to name. The role is the request context's,
 * the interface's language every sender's, the browser what the web sent; all of it kept as it was.
 *
 * **Support access with the request** (task 238; §12.5.6's task-238 row (5), (6)): an Organization Administrator who
 * names a report may let support read it for 24 hours. Refused before anything is stored for anyone else or with no
 * report; written, as the member, on the request's tenant transaction once the request is recorded — the store keeps a
 * transaction of its own for the window — so a grant that fails to write leaves a request whose reads every grant
 * check refuses, never a grant with no request.
 *
 * **A member's files** (task 237; §12.5.6's task-237 row (2), (4), (8)): five at most, 20 MB together, each of the
 * eight kinds its own bytes say — refused before anything is stored. Each is then stored under an id minted here, and
 * the request recorded naming them; where the window refuses it or the record fails, the objects stored are removed,
 * so a file is never kept for a request that is not. The worker scans them before either mail goes.
 */
export class SubmitSupportRequest {
  constructor(
    private readonly store: SupportRequestStore,
    private readonly channel: SupportChannelReader,
    private readonly now: Clock,
    private readonly taxonomy: TaxonomyRegistry,
    private readonly metering: MeteringStream,
    private readonly reports: ReportContexts,
    /** Where a file's bytes are kept, and removed again when the request is not recorded (task 237). */
    private readonly files: ObjectStorage & ObjectRemoval,
    /** A fresh file id — `randomUUID` outside a spec. */
    private readonly newId: () => string,
    /** Where a grant with the request is written (task 238) — `platform/support-access`'s log. */
    private readonly grants: SupportAccessGrants,
  ) {}

  async execute(command: SubmitSupportRequestCommand): Promise<{ readonly reference: string }> {
    if (this.channel.inForce() === null) throw new SupportChannelUnavailableError();

    const sender = await this.senderOf(command);
    if (sender === null) throw new SupportSenderRequiredError();
    const moduleKey = sender.accountId === null ? null : command.moduleKey;
    if (moduleKey !== null && !this.isRegisteredModule(moduleKey)) throw new SupportModuleUnknownError();
    const member = sender.accountId !== null;
    const attachments = this.admitted({ member, uploads: command.attachments });
    const grantsAccess = member && command.grantSupportAccess;
    if (grantsAccess) this.admitGrant(command);
    const report = member ? await this.reportOf(command) : null;

    await this.storeObjects(attachments);
    const recorded = await this.recordOrRemove(attachments, () => this.store.submit({
      throttleKey: supportRequestThrottleKey(
        sender.accountId === null ? { email: sender.email } : { accountId: sender.accountId },
      ),
      now: this.now(),
      sender,
      topic: command.topic,
      question: command.question,
      replyLocale: command.replyLocale,
      moduleKey,
      context: {
        report,
        role: member && command.organizationId !== null ? command.role : null,
        interfaceLocale: command.interfaceLocale,
        browser: command.browser,
        grantsSupportAccess: grantsAccess,
      },
      attachments: attachments.map((attachment) => attachment.recorded),
    }));
    if (recorded === null) throw new SupportRequestThrottledError();
    if (grantsAccess && report !== null && command.organizationId !== null && sender.accountId !== null) {
      await this.grants.grantWithRequest({
        organizationId: command.organizationId,
        ticketReference: recorded.reference,
        reportId: report.reportId,
        memberId: sender.accountId,
        at: this.now(),
      });
    }
    // A-06's support tickets per module (task 62.5; §12.5.6's task-69 row (3)): a member's request, on the request's own
    // tenant transaction. It commits after the request's own — the store keeps its transaction for the throttle's
    // reason — so a request whose response then failed is recorded and not counted, the cheaper of the two errors.
    if (command.organizationId !== null && sender.accountId !== null) {
      await this.metering.recordForOrganization({
        action: METERED_ACTION.SUPPORT_REQUEST_RECEIVED,
        subjectId: recorded.reference,
        actorId: sender.accountId,
        ...(moduleKey === null ? {} : { moduleKey }),
      });
    }
    return recorded;
  }

  /**
   * The files that may go, each with the id its object and row will share — or the refusal, before anything is stored.
   * The set's bounds first, as the reader meets them, then each file in order, so the one named is the first wrong.
   */
  private admitted(input: { readonly member: boolean; readonly uploads: readonly SupportAttachmentUpload[] }): AttachmentToStore[] {
    if (input.uploads.length === 0) return [];
    if (!input.member) throw new SupportAttachmentsNotAdmittedError();
    const refusal = supportAttachmentsRefusal(input.uploads.map((upload) => upload.body.length));
    if (refusal === SUPPORT_ATTACHMENTS_REFUSAL.TOO_MANY) throw new SupportAttachmentsTooManyError();
    if (refusal === SUPPORT_ATTACHMENTS_REFUSAL.TOO_LARGE) throw new SupportAttachmentsTooLargeError();
    return input.uploads.map((upload) => {
      const name = upload.name.trim();
      const kind =
        name.length === 0 || name.length > SUPPORT_ATTACHMENT_NAME_MAX_LENGTH
          ? null
          : supportAttachmentKindOf({ bytes: upload.body, name });
      if (kind === null) throw new SupportAttachmentRefusedError(upload.name);
      return { recorded: { id: this.newId(), name, kind, byteSize: upload.body.length }, body: upload.body };
    });
  }

  /** Every file's object, before the row naming it — a row with no object would be a link to nothing. */
  private async storeObjects(attachments: readonly AttachmentToStore[]): Promise<void> {
    try {
      for (const attachment of attachments) {
        await this.files.put({
          key: supportAttachmentKey(attachment.recorded.id),
          body: attachment.body,
          contentType: SUPPORT_ATTACHMENT_MEDIA_TYPE[attachment.recorded.kind],
        });
      }
    } catch (error) {
      await this.removeAll(attachments);
      throw error;
    }
  }

  /** Records the request, removing its files' objects where nothing was recorded — refused by the window, or failed. */
  private async recordOrRemove<T>(attachments: readonly AttachmentToStore[], record: () => Promise<T | null>): Promise<T | null> {
    let recorded: T | null;
    try {
      recorded = await record();
    } catch (error) {
      await this.removeAll(attachments);
      throw error;
    }
    if (recorded === null) await this.removeAll(attachments);
    return recorded;
  }

  /** Best effort: a removal that fails leaves an object no row names, which no link can reach — never the reverse. */
  private async removeAll(attachments: readonly AttachmentToStore[]): Promise<void> {
    await Promise.allSettled(
      attachments.map((attachment) => this.files.remove({ key: supportAttachmentKey(attachment.recorded.id) })),
    );
  }

  /** Support access is an Organization Administrator's to give, and only to a named report (task 238). */
  private admitGrant(command: SubmitSupportRequestCommand): void {
    if (command.role !== MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR) throw new SupportAccessNotAdministratorError();
    if (command.reportId === null) throw new SupportAccessWithoutReportError();
  }

  /** The report a member named, as the bound organization reads it — unknown to it is refused, nothing recorded. */
  private async reportOf(command: SubmitSupportRequestCommand): Promise<SupportReportNamed | null> {
    if (command.reportId === null) return null;
    // A reader of no organization has no tenant transaction to read a report on, and so no report to name.
    if (command.organizationId === null) throw new SupportReportUnknownError();
    const report = await this.reports.find({ reportId: command.reportId });
    if (report === null) throw new SupportReportUnknownError();
    return report;
  }

  /** A module some registered version of the standard has — a key a report could have reached. */
  private isRegisteredModule(moduleKey: string): boolean {
    return this.taxonomy
      .registeredVersions({ standard: TAXONOMY_STANDARD.VSME })
      .some((version) => this.taxonomy.taxonomy({ standard: TAXONOMY_STANDARD.VSME, version })?.modules.includes(moduleKey));
  }

  private async senderOf(command: SubmitSupportRequestCommand): Promise<SupportSender | null> {
    if (command.accountId !== null) {
      return this.store.senderOf({ accountId: command.accountId, organizationId: command.organizationId });
    }
    const { name, email } = command.visitor;
    if (name === undefined || name === '' || email === undefined || email === '') return null;
    return { accountId: null, name, email, organizationName: null };
  }
}
