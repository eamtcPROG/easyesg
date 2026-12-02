import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { ProblemType, problemTypeUri } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import { HmacAttachmentLinks } from '../src/infrastructure/adapters/attachment-link/hmac-attachment-links';
import { ClamdMalwareScanner } from '../src/infrastructure/adapters/malware-scanner/clamd-malware-scanner';
import { SupportRequestStoreRepository } from '../src/infrastructure/persistence/platform/support-request-store.repository';
import {
  SUPPORT_ATTACHMENTS_RECEIVED,
  SUPPORT_REQUEST_COPY,
  SUPPORT_REQUEST_KEPT_MONTHS,
  SUPPORT_REQUEST_RECEIVED,
} from '../src/modules/platform/support/constants/support.constants';
import { supportAttachmentKey } from '../src/modules/platform/support/domain/support-attachment-key';
import { PurgeSupportRequests } from '../src/modules/platform/support/use-cases/purge-support-requests.use-case';
import { ScanSupportAttachments } from '../src/modules/platform/support/use-cases/scan-support-attachments.use-case';
import { connectAs, required } from './support/database';
import { exportStorage } from './support/export-files';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

/**
 * A member's files on a request to support, over real HTTP and the test stack's scanner (task 237; FR-212 behaviour
 * 13, AC-10; `architecture.md` §12.5.6's task-237 row (1) … (8)) — stored with the request and held from both mails,
 * scanned by clamd with EICAR's signature, the infected file's bytes deleted and the mails released, support's link
 * serving the clean file for seven days and nothing else, and the files purged with their request.
 *
 * **What it needs and does not create**: the test stack's object storage and scanner, which `pretest:e2e` brings up,
 * and the support channel the seed publishes. **What it leaves**: nothing — every request it sent, its files' rows and
 * objects and the outbox rows are deleted as the owner.
 *
 * **EICAR is assembled here, at run time**, from two halves no scanner reads as a signature, so the repository holds no
 * file any scanner would quarantine; the test signature the stack loads is that string's digest.
 */
const RUN = `${process.pid}-${Date.now()}`;
const EICAR = Buffer.from(['X5O!P%@AP[4\\PZX54(P^)7CC)7}$', 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'].join(''));
const PDF = readFileSync(resolve(__dirname, '../../../config/downloads/data-checklist.en.pdf'));
const QUESTION = { topic: 'reporting', question: 'Ataşez factura de energie.', replyLocale: 'ro' };

interface StoredAttachment {
  readonly id: string;
  readonly file_name: string;
  readonly kind: string;
  readonly byte_size: number;
  readonly verdict: string;
}

describe('a request’s files, scanned (task 237)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let member: SignedInAccount;
  const storage = exportStorage();
  const links = new HmacAttachmentLinks(required('ATTACHMENT_SIGNING_KEY'));
  const scanner = new ClamdMalwareScanner({
    host: required('SCANNER_HOST'),
    port: Number(required('SCANNER_PORT')),
    timeoutMs: 30_000,
  });
  const keys: string[] = [];

  const http = () => request(app.getHttpServer());
  /** A multipart request as S-34 sends one, its files under `attachments`. */
  const sendWith = (files: readonly { readonly name: string; readonly body: Buffer }[], account?: SignedInAccount) => {
    let sending = http().post('/api/v1/support/requests');
    if (account !== undefined) sending = sending.set(account.authorization);
    for (const [field, value] of Object.entries(QUESTION)) sending = sending.field(field, value);
    for (const file of files) sending = sending.attach('attachments', file.body, file.name);
    return sending;
  };
  const referenceOf = (response: request.Response) => (response.body as { object: { reference: string } }).object.reference;
  const requestIdOf = async (reference: string) =>
    (await owner.query<{ id: string }[]>(`SELECT id FROM identity.support_request WHERE reference = $1`, [reference]))[0].id;
  const attachmentsOf = (requestId: string) =>
    owner.query<StoredAttachment[]>(
      `SELECT id, file_name, kind, byte_size, verdict FROM identity.support_attachment WHERE request_id = $1 ORDER BY position`,
      [requestId],
    );
  const outboxOf = (requestId: string) =>
    owner.query<{ event_type: string }[]>(
      `SELECT event_type FROM audit.outbox_event WHERE idempotency_key = ANY($1) ORDER BY event_type`,
      [[`support-attachments/${requestId}`, `support-request/${requestId}`, `support-request-copy/${requestId}`]],
    );
  const scan = () => new ScanSupportAttachments(new SupportRequestStoreRepository(worker), storage, scanner);

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-support-attachments-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-support-attachments-worker');
    member = await signInFreshAccount({ server: app.getHttpServer(), worker, email: `attach-${RUN}@support.test` });
  }, 60_000);

  afterAll(async () => {
    if (owner?.isInitialized) {
      const ids = await owner.query<{ id: string }[]>(
        `SELECT attachment.id FROM identity.support_attachment attachment
           JOIN identity.support_request request ON request.id = attachment.request_id
          WHERE request.sender_email LIKE $1`,
        [`%-${RUN}@support.test`],
      );
      for (const { id } of ids) await storage.remove({ key: supportAttachmentKey(id) });
      for (const key of keys) await storage.remove({ key });
      await owner.query(
        `DELETE FROM audit.outbox_event WHERE idempotency_key IN
           (SELECT prefix || id FROM identity.support_request
              CROSS JOIN (VALUES ('support-request/'), ('support-request-copy/'), ('support-attachments/')) AS mail (prefix)
             WHERE sender_email LIKE $1)`,
        [`%-${RUN}@support.test`],
      );
      await owner.query(`DELETE FROM identity.support_request WHERE sender_email LIKE $1`, [`%-${RUN}@support.test`]);
      await owner.query(`DELETE FROM identity.auth_attempt WHERE attempt_key LIKE ANY($1)`, [
        [`support-request:%${RUN}%`, `support-request:%${member?.accountId ?? RUN}%`],
      ]);
      await cleanupSignedInAccounts({ owner });
    }
    await app?.close();
    for (const source of [owner, worker]) if (source?.isInitialized) await source.destroy();
  });

  it('stores a member’s files with the request, holds both mails for the scan, and judges each by its bytes', async () => {
    const response = await sendWith(
      [
        { name: 'Listă de date.pdf', body: PDF },
        { name: 'consum.csv', body: EICAR },
      ],
      member,
    ).expect(201);
    const requestId = await requestIdOf(referenceOf(response));
    const files = await attachmentsOf(requestId);

    // The name as the browser sent it, in UTF-8; the kind as the bytes say; neither file judged yet.
    expect(files.map(({ file_name, kind, byte_size, verdict }) => ({ file_name, kind, byte_size, verdict }))).toEqual([
      { file_name: 'Listă de date.pdf', kind: 'pdf', byte_size: PDF.length, verdict: 'pending' },
      { file_name: 'consum.csv', kind: 'csv', byte_size: EICAR.length, verdict: 'pending' },
    ]);
    for (const file of files) expect(await storage.has({ key: supportAttachmentKey(file.id) })).toBe(true);
    // The scan's one row, and neither mail's (row (1)).
    expect(await outboxOf(requestId)).toEqual([{ event_type: SUPPORT_ATTACHMENTS_RECEIVED }]);

    // The worker's job: the scanner finds EICAR, the infected file's bytes go, and both mails are released, once.
    const scanned = await scan().execute({ requestId, lastAttempt: false });
    expect(scanned?.map((file) => file.verdict)).toEqual(['clean', 'infected']);
    expect(scanned?.[1].signature).toMatch(/Eicar-Test-Signature/u);
    expect((await attachmentsOf(requestId)).map((file) => file.verdict)).toEqual(['clean', 'infected']);
    expect(await storage.has({ key: supportAttachmentKey(files[0].id) })).toBe(true);
    expect(await storage.has({ key: supportAttachmentKey(files[1].id) })).toBe(false);
    expect(await outboxOf(requestId)).toEqual([
      { event_type: SUPPORT_ATTACHMENTS_RECEIVED },
      { event_type: SUPPORT_REQUEST_COPY },
      { event_type: SUPPORT_REQUEST_RECEIVED },
    ]);

    // A redelivered job judges nothing twice and queues no mail twice.
    await scan().execute({ requestId, lastAttempt: false });
    expect(await outboxOf(requestId)).toHaveLength(3);

    // AC-10: support's link serves the clean file as itself, under the member's name, kept by no cache.
    const live = Date.now() + 60_000;
    const served = await http()
      .get(`/api/v1/support/attachments/${links.sign({ attachmentId: files[0].id, expiresAt: live })}`)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(Buffer.compare(served.body as Buffer, PDF)).toBe(0);
    expect(served.headers['content-type']).toBe('application/pdf');
    expect(served.headers['cache-control']).toBe('private, no-store');
    expect(served.headers['x-content-type-options']).toBe('nosniff');
    expect(served.headers['content-disposition']).toContain(`filename*=UTF-8''List%C4%83%20de%20date.pdf`);

    // The infected file, an expired link and a forged one answer one refusal.
    for (const token of [
      links.sign({ attachmentId: files[1].id, expiresAt: live }),
      links.sign({ attachmentId: files[0].id, expiresAt: Date.now() - 1 }),
      new HmacAttachmentLinks('another-key-of-at-least-thirty-two-characters').sign({ attachmentId: files[0].id, expiresAt: live }),
    ]) {
      const refused = await http().get(`/api/v1/support/attachments/${token}`).expect(404);
      expect((refused.body as { type: string }).type).toBe(problemTypeUri(ProblemType.NotFound));
    }
  });

  it('marks a file the scanner cannot reach not checked on the last attempt, and deletes it', async () => {
    const response = await sendWith([{ name: 'a.pdf', body: PDF }], member).expect(201);
    const requestId = await requestIdOf(referenceOf(response));
    const unreachable = new ClamdMalwareScanner({ host: '127.0.0.1', port: 1, timeoutMs: 1_000 });
    const job = new ScanSupportAttachments(new SupportRequestStoreRepository(worker), storage, unreachable);

    await expect(job.execute({ requestId, lastAttempt: false })).rejects.toThrow();
    expect(await outboxOf(requestId)).toEqual([{ event_type: SUPPORT_ATTACHMENTS_RECEIVED }]);

    await job.execute({ requestId, lastAttempt: true });
    const [file] = await attachmentsOf(requestId);
    expect(file.verdict).toBe('unchecked');
    expect(await storage.has({ key: supportAttachmentKey(file.id) })).toBe(false);
    expect(await outboxOf(requestId)).toHaveLength(3);
  });

  it('refuses a visitor’s file, a sixth file and a file of no admitted kind, recording and storing nothing', async () => {
    const visitorEmail = `visitor-${RUN}@support.test`;
    const visitor = await http()
      .post('/api/v1/support/requests')
      .field('topic', 'other')
      .field('question', 'Un fișier.')
      .field('replyLocale', 'ro')
      .field('name', 'Ion Rusu')
      .field('email', visitorEmail)
      .attach('attachments', PDF, 'visitor.pdf')
      .expect(400);
    expect((visitor.body as { type: string }).type).toBe(problemTypeUri(ProblemType.ValidationFailed));

    await sendWith(Array.from({ length: 6 }, (_, index) => ({ name: `sixth-${index}.pdf`, body: PDF })), member).expect(400);

    const refused = await sendWith([{ name: 'factura.exe', body: Buffer.from('MZ\u0090\u0000') }], member).expect(400);
    expect((refused.body as { detail: string }).detail).toContain('factura.exe');

    const recorded = await owner.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM identity.support_attachment attachment
         JOIN identity.support_request request ON request.id = attachment.request_id
        WHERE request.sender_email = ANY($1) AND (attachment.file_name IN ('visitor.pdf', 'factura.exe') OR attachment.file_name LIKE 'sixth-%')`,
      [[visitorEmail, member.email]],
    );
    expect(recorded).toEqual([{ count: 0 }]);
  });

  it('accepts a request with no files as JSON, as it always did', async () => {
    const response = await http().post('/api/v1/support/requests').set(member.authorization).send(QUESTION).expect(201);
    const requestId = await requestIdOf(referenceOf(response));
    expect(await attachmentsOf(requestId)).toEqual([]);
    expect((await outboxOf(requestId)).map((row) => row.event_type)).toEqual([SUPPORT_REQUEST_COPY, SUPPORT_REQUEST_RECEIVED]);
  });

  // §12.5.7, row (7): a request's files go with it — their bytes first, then the rows, by the cascade.
  it('purges, as the worker, an old request’s files with it', async () => {
    const asOf = new Date('2026-11-30T00:30:00Z');
    const [old] = await owner.query<{ id: string }[]>(
      `INSERT INTO identity.support_request (sender_name, sender_email, topic, question, reply_locale, sent_at)
       VALUES ('Vechi', $3, 'other', 'Vechi.', 'ro', $1::timestamptz - make_interval(months => $2::int, days => 1))
       RETURNING id`,
      [asOf, SUPPORT_REQUEST_KEPT_MONTHS, `purged-${RUN}@support.test`],
    );
    const [file] = await owner.query<{ id: string }[]>(
      `INSERT INTO identity.support_attachment (id, request_id, position, file_name, kind, byte_size, verdict, judged_at)
       VALUES (gen_random_uuid(), $1, 0, 'vechi.pdf', 'pdf', $2, 'clean', now()) RETURNING id`,
      [old.id, PDF.length],
    );
    const key = supportAttachmentKey(file.id);
    keys.push(key);
    await storage.put({ key, body: PDF, contentType: 'application/pdf' });

    await new PurgeSupportRequests(new SupportRequestStoreRepository(worker), storage).execute({ asOf });

    expect(await storage.has({ key })).toBe(false);
    expect(await owner.query(`SELECT id FROM identity.support_attachment WHERE id = $1`, [file.id])).toEqual([]);
  });
});
