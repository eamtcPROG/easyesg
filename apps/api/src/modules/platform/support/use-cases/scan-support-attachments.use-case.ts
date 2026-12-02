import { SCAN_VERDICT, type MalwareScanner } from '@api/contracts/malware-scanner.port';
import type { ObjectReader, ObjectRemoval } from '@api/contracts/object-storage.port';
import { supportAttachmentKey } from '../domain/support-attachment-key';
import type { SupportRequestStore } from '../interfaces/support-request-store.interface';
import { ATTACHMENT_VERDICT, type AttachmentJudgement } from '../models/support-attachment.model';

export interface ScanSupportAttachmentsCommand {
  readonly requestId: string;
  /** Whether this is the job's last attempt, on which a file the scanner cannot judge is marked not checked. */
  readonly lastAttempt: boolean;
}

/** One file's verdict as this run left it, and the signature the scanner named where it found one — for the log. */
export interface AttachmentScanned {
  readonly attachmentId: string;
  readonly verdict: AttachmentJudgement;
  readonly signature: string | null;
}

/**
 * A member's files judged before either mail goes (task 237; FR-212 behaviour 13; `architecture.md` §12.5.6's task-237
 * row (1), (5), (6)), on the worker, from the outbox row the request was recorded with.
 *
 * 1. **Each file still `pending` is read and scanned**: clean, or infected. A scanner that cannot answer throws, and
 *    the job retries from the files still pending — **except on the last attempt**, where the file is marked not
 *    checked, so support is never held from a request for want of a scanner.
 * 2. **Any file not clean loses its object**, whether judged now or by an earlier attempt that failed before removing
 *    it — a removal of what is gone being no error, the step is safe to repeat.
 * 3. **The mails are released**, once each, naming every file with its verdict.
 *
 * A request purged before its scan — a queue stalled for 24 months — has nothing to judge and no mail to send.
 */
export class ScanSupportAttachments {
  constructor(
    private readonly store: Pick<SupportRequestStore, 'read' | 'judgeAttachment' | 'releaseMails'>,
    private readonly files: ObjectReader & ObjectRemoval,
    private readonly scanner: MalwareScanner,
  ) {}

  /** Each file's verdict, or `null` where the request was purged. */
  async execute(command: ScanSupportAttachmentsCommand): Promise<readonly AttachmentScanned[] | null> {
    const request = await this.store.read({ id: command.requestId });
    if (request === null) return null;

    const scanned: AttachmentScanned[] = [];
    for (const attachment of request.attachments) {
      const judged =
        attachment.verdict === ATTACHMENT_VERDICT.PENDING
          ? await this.judge({ attachmentId: attachment.id, lastAttempt: command.lastAttempt })
          : { attachmentId: attachment.id, verdict: attachment.verdict, signature: null };
      if (judged.verdict !== ATTACHMENT_VERDICT.CLEAN) {
        await this.files.remove({ key: supportAttachmentKey(attachment.id) });
      }
      scanned.push(judged);
    }
    await this.store.releaseMails({ requestId: request.id });
    return scanned;
  }

  private async judge(input: { readonly attachmentId: string; readonly lastAttempt: boolean }): Promise<AttachmentScanned> {
    let judged: AttachmentScanned;
    try {
      const body = await this.files.get({ key: supportAttachmentKey(input.attachmentId) });
      const result = await this.scanner.scan({ body });
      judged = {
        attachmentId: input.attachmentId,
        verdict: result.verdict === SCAN_VERDICT.INFECTED ? ATTACHMENT_VERDICT.INFECTED : ATTACHMENT_VERDICT.CLEAN,
        signature: result.signature,
      };
    } catch (error) {
      if (!input.lastAttempt) throw error;
      judged = { attachmentId: input.attachmentId, verdict: ATTACHMENT_VERDICT.UNCHECKED, signature: null };
    }
    // Judged before the object goes: a removal that then fails is repeated by the next attempt, never a verdict.
    await this.store.judgeAttachment({ attachmentId: input.attachmentId, verdict: judged.verdict });
    return judged;
  }
}
