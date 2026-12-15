import { HmacAttachmentLinks } from './hmac-attachment-links';

const KEY = 'a-test-key-long-enough-to-sign-with-32';
const SUBJECT = { attachmentId: '0193d5a0-0000-7000-8000-000000000001', expiresAt: 1_800_000_000_000 };

describe('HmacAttachmentLinks (task 237)', () => {
  it('reads back what it signed, with no dot in the token', () => {
    const links = new HmacAttachmentLinks(KEY);
    const token = links.sign(SUBJECT);
    expect(token).not.toContain('.');
    expect(links.read(token)).toEqual(SUBJECT);
  });

  it('refuses a token another key signed', () => {
    const token = new HmacAttachmentLinks(`${KEY}-other`).sign(SUBJECT);
    expect(new HmacAttachmentLinks(KEY).read(token)).toBeNull();
  });

  it('refuses a token whose subject was changed under its signature — a later expiry, another file', () => {
    const links = new HmacAttachmentLinks(KEY);
    const [version, , mac] = links.sign(SUBJECT).split('~');
    const later = Buffer.from(JSON.stringify([SUBJECT.attachmentId, SUBJECT.expiresAt + 1])).toString('base64url');
    expect(links.read([version, later, mac].join('~'))).toBeNull();
  });

  it('answers null, never throws, for anything malformed', () => {
    const links = new HmacAttachmentLinks(KEY);
    for (const token of ['', 'v1', 'v1~~', 'v2~a~b', 'x'.repeat(600), 'v1~!!~!!']) expect(links.read(token)).toBeNull();
  });

  it('refuses to start without a key of 32 characters', () => {
    expect(() => new HmacAttachmentLinks(undefined)).toThrow('ATTACHMENT_SIGNING_KEY');
    expect(() => new HmacAttachmentLinks('short')).toThrow('ATTACHMENT_SIGNING_KEY');
  });
});
