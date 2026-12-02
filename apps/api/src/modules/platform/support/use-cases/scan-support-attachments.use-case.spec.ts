import type { MalwareScanner } from '@api/contracts/malware-scanner.port';
import type { SupportRequestStore } from '../interfaces/support-request-store.interface';
import type { AttachmentJudgement, SupportAttachment } from '../models/support-attachment.model';
import type { SupportRequest } from '../models/support-request.model';
import { ScanSupportAttachments } from './scan-support-attachments.use-case';

const file = (id: string, verdict: SupportAttachment['verdict'] = 'pending'): SupportAttachment => ({
  id,
  name: `${id}.pdf`,
  kind: 'pdf',
  byteSize: 10,
  verdict,
});

/**
 * Task 237 (§12.5.6's task-237 row (1), (5), (6)): every file judged once, the bytes of any not clean deleted, the mails
 * released once judged — and a scanner that cannot answer retried, until the last attempt marks the file not checked.
 */
const scanning = (input: {
  readonly attachments: readonly SupportAttachment[];
  readonly scanner: MalwareScanner;
  readonly purged?: boolean;
}) => {
  const judged: [string, AttachmentJudgement][] = [];
  const removed: string[] = [];
  const released: string[] = [];
  const request = { id: 'request-1', attachments: input.attachments } as unknown as SupportRequest;
  const store: Pick<SupportRequestStore, 'read' | 'judgeAttachment' | 'releaseMails'> = {
    read: () => Promise.resolve(input.purged === true ? null : request),
    judgeAttachment: ({ attachmentId, verdict }) => Promise.resolve(void judged.push([attachmentId, verdict])),
    releaseMails: ({ requestId }) => Promise.resolve(void released.push(requestId)),
  };
  const files = {
    get: ({ key }: { key: string }) => Promise.resolve(Buffer.from(key)),
    remove: ({ key }: { key: string }) => Promise.resolve(void removed.push(key)),
  };
  return { use: new ScanSupportAttachments(store, files, input.scanner), judged, removed, released };
};

/** A scanner finding the signature in any file whose key names `infected`. */
const scanner: MalwareScanner = {
  scan: ({ body }) =>
    Promise.resolve(
      body.toString().includes('infected')
        ? { verdict: 'infected', signature: 'Eicar-Test-Signature' }
        : { verdict: 'clean', signature: null },
    ),
};
const unreachable: MalwareScanner = { scan: () => Promise.reject(new Error('ECONNREFUSED')) };

describe('ScanSupportAttachments (task 237)', () => {
  it('judges each file, deletes an infected one’s bytes, and releases the mails', async () => {
    const { use, judged, removed, released } = scanning({ attachments: [file('clean-1'), file('infected-2')], scanner });
    const scanned = await use.execute({ requestId: 'request-1', lastAttempt: false });

    expect(judged).toEqual([
      ['clean-1', 'clean'],
      ['infected-2', 'infected'],
    ]);
    expect(removed).toEqual(['support-attachments/infected-2']);
    expect(released).toEqual(['request-1']);
    expect(scanned?.[1]).toEqual({ attachmentId: 'infected-2', verdict: 'infected', signature: 'Eicar-Test-Signature' });
  });

  it('fails, to be retried, while the scanner cannot answer — judging nothing and releasing no mail', async () => {
    const { use, judged, released } = scanning({ attachments: [file('a')], scanner: unreachable });
    await expect(use.execute({ requestId: 'request-1', lastAttempt: false })).rejects.toThrow('ECONNREFUSED');
    expect(judged).toEqual([]);
    expect(released).toEqual([]);
  });

  it('on the last attempt marks a file it could not judge not checked, deletes it, and releases the mails', async () => {
    const { use, judged, removed, released } = scanning({ attachments: [file('a')], scanner: unreachable });
    await use.execute({ requestId: 'request-1', lastAttempt: true });
    expect(judged).toEqual([['a', 'unchecked']]);
    expect(removed).toEqual(['support-attachments/a']);
    expect(released).toEqual(['request-1']);
  });

  it('judges no file twice on a redelivery, and deletes again what an earlier attempt judged and failed to delete', async () => {
    const { use, judged, removed, released } = scanning({
      attachments: [file('a', 'clean'), file('b', 'infected')],
      scanner: unreachable,
    });
    await use.execute({ requestId: 'request-1', lastAttempt: false });
    expect(judged).toEqual([]);
    expect(removed).toEqual(['support-attachments/b']);
    expect(released).toEqual(['request-1']);
  });

  it('does nothing for a request purged before its scan', async () => {
    const { use, released } = scanning({ attachments: [], scanner, purged: true });
    expect(await use.execute({ requestId: 'request-1', lastAttempt: false })).toBeNull();
    expect(released).toEqual([]);
  });
});
