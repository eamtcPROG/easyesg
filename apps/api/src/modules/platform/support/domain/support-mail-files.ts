import { supportAttachmentSize, type SupportAttachmentSizeUnit } from '@easyesg/validation';
import { ATTACHMENT_VERDICT, type SupportAttachment } from '../models/support-attachment.model';

/**
 * One file as a mail's files block words it (task 237): its verdict as the row's `state`, which picks its words, the
 * name the reader gave it, its size, and — in support's mail alone, and only for a clean file — the link that opens it.
 */
export interface SupportMailFile {
  readonly state: SupportAttachment['verdict'];
  readonly name: string;
  readonly amount: number;
  readonly unit: SupportAttachmentSizeUnit;
  readonly link?: string;
}

/**
 * A request's files as both mails carry them (task 237; FR-212 behaviour 13; §12.5.6's task-237 row (1), (3)), in the
 * order attached. **`linkOf` is support's alone**: the sender's copy names each file and what became of it, and links
 * none — the sender holds their files already.
 */
export const supportMailFiles = (input: {
  readonly attachments: readonly SupportAttachment[];
  readonly linkOf?: (attachmentId: string) => string;
}): SupportMailFile[] =>
  input.attachments.map((attachment) => ({
    state: attachment.verdict,
    name: attachment.name,
    ...supportAttachmentSize(attachment.byteSize),
    ...(input.linkOf !== undefined && attachment.verdict === ATTACHMENT_VERDICT.CLEAN ? { link: input.linkOf(attachment.id) } : {}),
  }));
