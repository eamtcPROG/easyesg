import { SupportAttachmentUnavailableError } from '../errors/support.errors';
import type { AttachmentLinkSubject } from '../interfaces/attachment-links.interface';
import type { AttachmentToServe } from '../interfaces/support-request-store.interface';
import { ReadSupportAttachment } from './read-support-attachment.use-case';

const NOW = new Date('2026-12-02T10:00:00Z');

/** Task 237 (§12.5.6's task-237 row (3)): a link opens one clean file for seven days, and answers nothing otherwise. */
const reading = (input: { readonly subject: AttachmentLinkSubject | null; readonly attachment: AttachmentToServe | null }) =>
  new ReadSupportAttachment(
    { sign: () => 'unused', read: () => input.subject },
    () => NOW,
    { attachmentToServe: () => Promise.resolve(input.attachment) },
    { get: ({ key }) => Promise.resolve(Buffer.from(key)) },
  );

const LIVE = { attachmentId: 'file-1', expiresAt: NOW.getTime() + 1 };
const CLEAN: AttachmentToServe = { name: 'Factură.xlsx', kind: 'xlsx', verdict: 'clean' };

describe('ReadSupportAttachment (task 237)', () => {
  it('serves a clean file as the kind it was judged, under the reader’s name', async () => {
    const served = await reading({ subject: LIVE, attachment: CLEAN }).execute({ token: 't' });
    expect(served.body.toString()).toBe('support-attachments/file-1');
    expect(served.mediaType).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(served.disposition).toContain(`filename*=UTF-8''Factur%C4%83.xlsx`);
  });

  it.each([
    ['a token this key did not sign', { subject: null, attachment: CLEAN }],
    ['an expired link', { subject: { ...LIVE, expiresAt: NOW.getTime() }, attachment: CLEAN }],
    ['a file no longer kept', { subject: LIVE, attachment: null }],
    ['a file refused', { subject: LIVE, attachment: { ...CLEAN, verdict: 'infected' as const } }],
    ['a file not checked', { subject: LIVE, attachment: { ...CLEAN, verdict: 'unchecked' as const } }],
  ])('answers one refusal for %s', async (_, input) => {
    await expect(reading(input).execute({ token: 't' })).rejects.toBeInstanceOf(SupportAttachmentUnavailableError);
  });
});
