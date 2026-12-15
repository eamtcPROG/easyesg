import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import type {
  AttachmentLinkSubject,
  AttachmentLinks,
} from '@api/modules/platform/support/interfaces/attachment-links.interface';

/**
 * `ATTACHMENT_LINKS` as an HMAC-SHA256 over the subject, under a key HKDF-derived from `ATTACHMENT_SIGNING_KEY` (task
 * 237; §12.5.6's task-237 row (3)) — `HmacUnsubscribeTokens`' shape, for its reasons: **`v1~<subject>~<mac>`**, each
 * part base64url, the MAC over the version and the subject together, and `~` rather than `.` because the token is a
 * path segment of `apps/web`'s address, where a dotted path reads as a file.
 *
 * **`read` answers `null` for anything it cannot vouch for** and never throws, since a token arrives from a link anyone
 * can edit; the MAC is compared in constant time and the subject decoded only after it verifies. Whether the subject
 * has expired is the caller's to judge, against its clock.
 */
export class HmacAttachmentLinks implements AttachmentLinks {
  private readonly key: Buffer;

  constructor(secret: string | undefined) {
    if (!secret || secret.length < MINIMUM_SECRET_LENGTH) {
      throw new Error(
        `ATTACHMENT_SIGNING_KEY must be set to at least ${MINIMUM_SECRET_LENGTH} characters; support's links to a request's files cannot be signed or checked without it`,
      );
    }
    this.key = Buffer.from(hkdfSync('sha256', secret, '', `easyesg-support-attachment-${VERSION}`, KEY_LENGTH_BYTES));
  }

  sign(subject: AttachmentLinkSubject): string {
    const body = Buffer.from(JSON.stringify([subject.attachmentId, subject.expiresAt])).toString('base64url');
    return [VERSION, body, this.mac(body).toString('base64url')].join(SEPARATOR);
  }

  read(token: string): AttachmentLinkSubject | null {
    if (token.length > MAXIMUM_TOKEN_LENGTH) return null;
    const parts = token.split(SEPARATOR);
    if (parts.length !== 3 || parts[0] !== VERSION) return null;
    const [, body, presented] = parts;

    const expected = this.mac(body);
    const given = Buffer.from(presented, 'base64url');
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

    return subjectOf(Buffer.from(body, 'base64url').toString('utf8'));
  }

  private mac(body: string): Buffer {
    return createHmac('sha256', this.key).update(`${VERSION}${SEPARATOR}${body}`).digest();
  }
}

const subjectOf = (json: string): AttachmentLinkSubject | null => {
  let decoded: unknown;
  try {
    decoded = JSON.parse(json);
  } catch {
    return null;
  }
  if (!Array.isArray(decoded) || decoded.length !== 2) return null;
  const [attachmentId, expiresAt] = decoded as unknown[];
  if (typeof attachmentId !== 'string' || !UUID.test(attachmentId)) return null;
  if (typeof expiresAt !== 'number' || !Number.isSafeInteger(expiresAt)) return null;
  return { attachmentId, expiresAt };
};

const VERSION = 'v1';
const SEPARATOR = '~';
const KEY_LENGTH_BYTES = 32;
const MINIMUM_SECRET_LENGTH = 32;
const MAXIMUM_TOKEN_LENGTH = 512;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;
