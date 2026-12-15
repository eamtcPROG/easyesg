import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { ProblemType, problemTypeUri } from '../src/app/filters/problem-types';
import { OBJECT_STORAGE, type ObjectStorage } from '../src/contracts/object-storage.port';
import { configureHttpApp } from '../src/main.http';

/**
 * S-32's downloads over real HTTP (task 234; `architecture.md` §12.5.6's task-234 row (3)): the list in the language
 * asked, in order; a file served as itself — the committed bytes, saved under its title, cacheable and named by its
 * digest; a key not in force refused; and **an object changed under its key refused rather than handed out**.
 *
 * **What it needs and does not create**: the three downloads `pretest:e2e`'s `config:seed` publishes and the files it
 * stores in the test stack's object storage before publishing them — the worksheet written by the seed from the factor
 * set since task 266. **What it leaves**: nothing — the one object it
 * overwrites it puts back.
 */
describe('help downloads (task 234)', () => {
  let app: NestExpressApplication;
  const http = () => request(app.getHttpServer());

  const committed = (file: string) => readFileSync(resolve(process.cwd(), '../../config/downloads', file));
  const artefact = (key: string) =>
    JSON.parse(readFileSync(resolve(process.cwd(), `../../config/seed/help-download.${key}.json`), 'utf8')) as {
      locales: Record<string, { file: string; sha256: string; title: string }>;
    };
  /** A request whose body is read as the bytes it carried — supertest buffers a binary type only when told to. */
  const bytes = (call: request.Test): request.Test =>
    call.buffer(true).parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => done(null, Buffer.concat(chunks)));
    });

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('lists the three in order, each in the language asked, with a PDF’s pages', async () => {
    const response = await http().get('/api/v1/content/help/downloads?locale=ru').expect(200);
    expect((response.body as { objects: unknown[] }).objects).toEqual([
      expect.objectContaining({ key: 'data-checklist', locale: 'ru', title: 'Список данных для сбора', format: 'pdf', pages: 2 }),
      expect.objectContaining({ key: 'vsme-one-page', locale: 'ru', format: 'pdf', pages: 1 }),
      expect.objectContaining({ key: 'energy-worksheet', locale: 'ru', format: 'xlsx', pages: null }),
    ]);
  });

  it('serves a file as the committed bytes, saved under its title, cacheable and named by its digest', async () => {
    const { file, sha256 } = artefact('data-checklist').locales.ro;
    const response = await bytes(http().get('/api/v1/content/help/downloads/data-checklist/file?locale=ro')).expect(200);
    expect(Buffer.compare(response.body as Buffer, committed(file))).toBe(0);
    expect(response.headers['content-type']).toBe('application/pdf');
    expect(response.headers['content-disposition']).toBe(
      `attachment; filename="Lista datelor de strans.pdf"; filename*=UTF-8''${encodeURIComponent('Lista datelor de strâns.pdf')}`,
    );
    expect(response.headers['cache-control']).toBe('public, max-age=300');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers.etag).toBe(`"${sha256}"`);
    // Unenveloped: the body is the file, never `{ object }`.
    expect(createHash('sha256').update(response.body as Buffer).digest('hex')).toBe(sha256);
  });

  it('serves the worksheet as a workbook, named by the download’s key where its title has no Latin letters', async () => {
    const response = await bytes(http().get('/api/v1/content/help/downloads/energy-worksheet/file?locale=ru')).expect(200);
    expect(response.headers['content-type']).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(response.headers['content-disposition']).toMatch(/^attachment; filename="energy-worksheet\.xlsx"; filename\*=UTF-8''/u);
    // Written by the platform from the factor set in the store since task 266, so no committed file to compare: the
    // bytes are the ones the slot names by digest, and a zip.
    const body = response.body as Buffer;
    expect(response.headers.etag).toBe(`"${createHash('sha256').update(body).digest('hex')}"`);
    expect(body.subarray(0, 2).toString('latin1')).toBe('PK');
  });

  it('refuses a key not in force as not found, and a language the platform does not publish in', async () => {
    const missing = await http().get('/api/v1/content/help/downloads/nothing-here/file?locale=ro').expect(404);
    expect((missing.body as { type: string }).type).toBe(problemTypeUri(ProblemType.NotFound));
    await http().get('/api/v1/content/help/downloads/data-checklist/file?locale=de').expect(400);
    await http().get('/api/v1/content/help/downloads?locale=de').expect(400);
  });

  it('refuses a file whose stored bytes are not the ones published, rather than hand them out', async () => {
    const { file, sha256 } = artefact('vsme-one-page').locales.en;
    const storage = app.get<ObjectStorage>(OBJECT_STORAGE, { strict: false });
    const key = `help-downloads/${sha256}`;
    await storage.put({ key, body: Buffer.from('%PDF- not the published file'), contentType: 'application/pdf' });
    try {
      await http().get('/api/v1/content/help/downloads/vsme-one-page/file?locale=en').expect(500);
    } finally {
      await storage.put({ key, body: committed(file), contentType: 'application/pdf' });
    }
    await http().get('/api/v1/content/help/downloads/vsme-one-page/file?locale=en').expect(200);
  });
});
