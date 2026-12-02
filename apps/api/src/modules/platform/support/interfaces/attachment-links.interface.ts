/**
 * Support's link to a request's file, as a signed token (task 237; §12.5.6's task-237 row (3)).
 *
 * **Signed, never stored**: the token names one file and when it stops working, and the signature is all that makes it
 * unforgeable. Seven days is the whole of its revocation — a link mailed is a link anyone holding the mail can follow,
 * which is why it is short — and a file refused or purged answers no link whatever the token says.
 */
export interface AttachmentLinks {
  sign(subject: AttachmentLinkSubject): string;
  /** The file and expiry a token names, or `null` for any token this key did not sign — never a throw. */
  read(token: string): AttachmentLinkSubject | null;
}

export interface AttachmentLinkSubject {
  readonly attachmentId: string;
  /** When the link stops working, in epoch milliseconds. */
  readonly expiresAt: number;
}

export const ATTACHMENT_LINKS = Symbol('ATTACHMENT_LINKS');
