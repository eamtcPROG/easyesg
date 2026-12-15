import type { SupportAttachmentKind } from '@easyesg/validation';

/**
 * Where a request's file stands (task 237; §12.5.6's task-237 row (1), (6)): recorded `pending`, then judged once by the
 * worker — `clean`, linked from support's mail; `infected`, its object deleted and never linked; `unchecked`, the
 * scanner unreachable by the job's last attempt, deleted and never linked as well. The table's `CHECK` is the
 * database's copy.
 */
export const ATTACHMENT_VERDICT = {
  PENDING: 'pending',
  CLEAN: 'clean',
  INFECTED: 'infected',
  UNCHECKED: 'unchecked',
} as const;

export type AttachmentVerdict = (typeof ATTACHMENT_VERDICT)[keyof typeof ATTACHMENT_VERDICT];

const VERDICTS: readonly string[] = Object.values(ATTACHMENT_VERDICT);

export const isAttachmentVerdict = (value: unknown): value is AttachmentVerdict =>
  typeof value === 'string' && VERDICTS.includes(value);

/** A judgement — any verdict but the one a file is recorded with. */
export type AttachmentJudgement = Exclude<AttachmentVerdict, typeof ATTACHMENT_VERDICT.PENDING>;

/** One file on a request, as the worker scans it and the mails name it. */
export interface SupportAttachment {
  readonly id: string;
  readonly name: string;
  readonly kind: SupportAttachmentKind;
  readonly byteSize: number;
  readonly verdict: AttachmentVerdict;
}

/** A file to record with its request — its object already stored under `supportAttachmentKey(id)`. */
export type SupportAttachmentRecorded = Omit<SupportAttachment, 'verdict'>;
