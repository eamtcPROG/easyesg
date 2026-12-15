import { SUPPORT_ATTACHMENT_MEDIA_TYPE } from '@easyesg/validation';
import type { Clock } from '@api/contracts/clock.port';
import type { ObjectReader } from '@api/contracts/object-storage.port';
import { attachmentDisposition } from '../domain/attachment-disposition';
import { supportAttachmentKey } from '../domain/support-attachment-key';
import { SupportAttachmentUnavailableError } from '../errors/support.errors';
import type { AttachmentLinks } from '../interfaces/attachment-links.interface';
import type { SupportRequestStore } from '../interfaces/support-request-store.interface';
import { ATTACHMENT_VERDICT } from '../models/support-attachment.model';

/** A file as support's link answers it: its bytes, how they are served, and the name the reader gave it. */
export interface SupportAttachmentServed {
  readonly name: string;
  readonly mediaType: string;
  /** How it is saved — the reader's name, as `attachmentDisposition` writes it. */
  readonly disposition: string;
  readonly body: Buffer;
}

/**
 * Support opens a file from its mail (task 237; FR-212 AC-10; `architecture.md` §12.5.6's task-237 row (3)), with no
 * session: **the link is the credential**, signed for one file and seven days. A link forged, expired, or to a file
 * that is not clean or no longer kept answers one refusal, so a link says nothing of which. The bytes are served as the
 * kind they were judged, whatever the upload declared.
 */
export class ReadSupportAttachment {
  constructor(
    private readonly links: AttachmentLinks,
    private readonly now: Clock,
    private readonly store: Pick<SupportRequestStore, 'attachmentToServe'>,
    private readonly files: ObjectReader,
  ) {}

  async execute(command: { readonly token: string }): Promise<SupportAttachmentServed> {
    const subject = this.links.read(command.token);
    if (subject === null || subject.expiresAt <= this.now().getTime()) throw new SupportAttachmentUnavailableError();
    const attachment = await this.store.attachmentToServe({ attachmentId: subject.attachmentId });
    if (attachment === null || attachment.verdict !== ATTACHMENT_VERDICT.CLEAN) throw new SupportAttachmentUnavailableError();
    const body = await this.files.get({ key: supportAttachmentKey(subject.attachmentId) });
    return {
      name: attachment.name,
      mediaType: SUPPORT_ATTACHMENT_MEDIA_TYPE[attachment.kind],
      disposition: attachmentDisposition({ name: attachment.name, extension: attachment.kind }),
      body,
    };
  }
}
