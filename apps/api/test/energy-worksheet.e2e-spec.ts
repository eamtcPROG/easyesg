import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { readPart } from '@easyesg/xlsx-patch';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { FACTOR_SET_CHANGED } from '../src/contracts/latest-factor-set.port';
import { OBJECT_STORAGE } from '../src/contracts/object-storage.port';
import type { S3ObjectStorage } from '../src/infrastructure/adapters/object-storage/s3-object-storage';
import { XlsxEnergyWorksheetWriter } from '../src/infrastructure/adapters/workbook/xlsx-energy-worksheet.writer';
import { ConfigurationPublisher } from '../src/infrastructure/configuration/configuration-publisher.service';
import { ConfigurationStore } from '../src/infrastructure/configuration/configuration-store.service';
import { LatestFactorSetRepository } from '../src/infrastructure/persistence/core/latest-factor-set.repository';
import { HelpDownloadSlotsRepository } from '../src/infrastructure/persistence/platform/help-download-slots.repository';
import { SQL_STATE, hasSqlState } from '../src/infrastructure/persistence/sql-state';
import { configureHttpApp } from '../src/main.http';
import { EMISSION_FACTOR_SET_CONFIG_KIND } from '../src/modules/core/calculator/constants/calculator.constants';
import { ADMIN_ROLE } from '../src/modules/platform/admin/models/admin-session.model';
import { CONSOLE_ROLE } from '../src/modules/platform/admin/models/console-role.model';
import { FactorSetChangedHandler } from '../src/modules/platform/content/consumers/factor-set-changed.handler';
import { KeepWorksheetInStep } from '../src/modules/platform/content/use-cases/keep-worksheet-in-step.use-case';
import { connectAs, databaseNow, deleteFactorSetReplacements } from './support/database';
import { ADMIN_ORIGIN, cleanupSignedInOperators, signInOperator, type SignedInOperator } from './support/signed-in-operator';

/**
 * S-32's energy worksheet follows a factor set published on A-05, with no release (task 266; FR-61, FR-71;
 * `architecture.md` §12.5.6's task-266 row) — the task's acceptance, over real HTTP and the real store.
 *
 * **What only this suite can prove**: that A-05's publication announces `calculator.factor_set_changed` on its own
 * transaction; that the worker's handler, run as `esg_worker` over the real repositories and object storage, writes the
 * worksheet from the set now latest and publishes it; that S-32's download then computes with the new factors; that a
 * revert puts back the very bytes the seed wrote; and that the worker may publish a download and nothing else. **An api
 * e2e run has no worker**, so the handler is run by hand on the outbox row the publication wrote.
 *
 * **What it needs and does not create**: the worksheet `pretest:e2e`'s `config:seed` writes from the seeded set. **What
 * it leaves**: the slot moved two revisions on, holding what the seed wrote, and the files of both sets in object
 * storage under their digests — nothing deletes one (the task-234 row (2)).
 */
const RUN = `${process.pid}-${Date.now()}`;
const COUNTRY = 'md';
const MOVED_LABEL = '2026.9';
const MOVED_FACTOR = '0.31';

interface FactorSlot {
  readonly revision: number;
  readonly validFrom: string | null;
  readonly validTo: string | null;
  readonly payload: { label: string; sources: { emissionFactor: string }[] } & Record<string, unknown>;
}

/** What the trigger on both of the store's tables says to the worker's role. */
const DOWNLOADS_ONLY = 'the worker may publish help downloads only';

describe('the energy worksheet follows a factor set published on A-05 (task 266)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let application: DataSource;
  let worker: DataSource;
  let operator: SignedInOperator;
  let began: Date;
  let seeded: FactorSlot | undefined;
  /** The English file's digest as the seed wrote it. */
  let seededEtag: string | undefined;
  let moved = false;

  const http = () => request(app.getHttpServer());
  /** A request whose body is read as the bytes it carried — supertest buffers a binary type only when told to. */
  const bytes = (call: request.Test): request.Test =>
    call.buffer(true).parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => done(null, Buffer.concat(chunks)));
    });
  const download = async (locale: string) => {
    const response = await bytes(http().get(`/api/v1/content/help/downloads/energy-worksheet/file?locale=${locale}`)).expect(200);
    return { body: response.body as Buffer, etag: response.headers.etag };
  };
  /** The factors sheet's tonnes per MWh for the first line, and the figures sheet's whole text. */
  const read = (workbook: Buffer) => ({
    firstFactor: /<c r="D2"[^>]*><v>([^<]*)<\/v>/u.exec(readPart(workbook, 'xl/worksheets/sheet2.xml') ?? '')?.[1],
    figures: readPart(workbook, 'xl/worksheets/sheet1.xml') ?? '',
  });

  /** The latest window of Moldova's set, as A-05 reads it — its revisions are listed by start, an open start first. */
  const latestFactorSlot = async (): Promise<FactorSlot> => {
    const response = await http().get('/api/v1/admin/rules').set(operator.cookie).set('origin', ADMIN_ORIGIN).expect(200);
    const { sets } = (response.body as { object: { sets: { family: string; scope: string; revisions: FactorSlot[] }[] } }).object;
    const slot = sets.find((set) => set.family === 'factor_set' && set.scope === COUNTRY)?.revisions.at(-1);
    if (slot === undefined) throw new Error('A-05 lists no factor set for md');
    return slot;
  };

  /** The worker, by hand: the newest change the publisher announced, handed to its handler over `esg_worker`. */
  const keepAsTheWorker = async (): Promise<number> => {
    const announced = await owner.query<{ payload: Record<string, unknown> }[]>(
      `SELECT payload FROM audit.outbox_event
        WHERE event_type = $1 AND organization_id IS NULL AND payload->>'scope' = $2 AND occurred_at >= $3
        ORDER BY occurred_at DESC`,
      [FACTOR_SET_CHANGED, COUNTRY, began],
    );
    const keep = new KeepWorksheetInStep(
      new LatestFactorSetRepository(worker),
      new XlsxEnergyWorksheetWriter(),
      app.get<S3ObjectStorage>(OBJECT_STORAGE, { strict: false }),
      new HelpDownloadSlotsRepository(worker, new ConfigurationPublisher(worker)),
    );
    await new FactorSetChangedHandler(keep).handle(announced[0]?.payload ?? {});
    await app.get(ConfigurationStore).refreshIfStale();
    return announced.length;
  };

  const putBack = async () => {
    if (!moved || seeded === undefined) return;
    await app.get(ConfigurationPublisher).revert({ kind: EMISSION_FACTOR_SET_CONFIG_KIND, scope: COUNTRY, toRevision: seeded.revision });
    moved = false;
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-energy-worksheet-owner');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-energy-worksheet-app');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-energy-worksheet-worker');
    began = await databaseNow(owner);
    operator = await signInOperator({
      server: app.getHttpServer(),
      application,
      email: `worksheet-ops-${RUN}@easyesg.md`,
      role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
      consoleRoles: [CONSOLE_ROLE.OPERATIONS],
    });
  }, 180_000);

  afterAll(async () => {
    if (app !== undefined && worker?.isInitialized) {
      await putBack();
      await keepAsTheWorker();
    }
    if (owner?.isInitialized) {
      await deleteFactorSetReplacements({ owner, scope: COUNTRY, since: began });
      await cleanupSignedInOperators({ owner });
    }
    await app?.close();
    for (const source of [owner, application, worker]) {
      if (source?.isInitialized) await source.destroy();
    }
  });

  it('is offered as the seed wrote it, computing with the latest window of the seeded set', async () => {
    seeded = await latestFactorSlot();
    const { body, etag } = await download('en');
    seededEtag = etag;
    const { firstFactor, figures } = read(body);
    expect(firstFactor).toBe(seeded.payload.sources[0].emissionFactor);
    expect(figures).toContain(seeded.payload.label);
  });

  it('computes with a set published on A-05 once the worker has handled the change, in every language', async () => {
    if (seeded === undefined) throw new Error('the first case reads the seeded slot');
    const before = await download('en');
    const payload = {
      ...seeded.payload,
      label: MOVED_LABEL,
      sources: seeded.payload.sources.map((source, index) => (index === 0 ? { ...source, emissionFactor: MOVED_FACTOR } : source)),
    };
    await http()
      .put(`/api/v1/admin/rules/factor_set/${COUNTRY}`)
      .set(operator.cookie)
      .set('origin', ADMIN_ORIGIN)
      .send({ payload, validFrom: seeded.validFrom, validTo: seeded.validTo, read: { revisions: [seeded.revision], draftedAt: null } })
      .expect(200);
    moved = true;

    // Nothing moves until the worker has handled the change: the request tier writes no worksheet.
    expect((await download('en')).etag).toBe(before.etag);
    await expect(keepAsTheWorker()).resolves.toBe(1);

    for (const locale of ['ro', 'en', 'ru']) {
      const { firstFactor, figures } = read((await download(locale)).body);
      expect([locale, firstFactor, figures.includes(MOVED_LABEL)]).toEqual([locale, MOVED_FACTOR, true]);
    }
    expect((await download('en')).etag).not.toBe(before.etag);
  });

  it('is put back byte for byte by a revert, which the worker handles as it handled the publication', async () => {
    const published = await download('en');
    await putBack();
    await expect(keepAsTheWorker()).resolves.toBe(2);
    const reverted = await download('en');
    expect(reverted.etag).not.toBe(published.etag);
    expect(reverted.etag).toBe(seededEtag);
    expect(read(reverted.body).firstFactor).toBe(seeded?.payload.sources[0].emissionFactor);
    expect(read(reverted.body).figures).toContain(seeded?.payload.label);
  });

  it('lets the worker publish a download and refuses it any other kind, below the application', async () => {
    const refused = await new ConfigurationPublisher(worker)
      .publish({ kind: EMISSION_FACTOR_SET_CONFIG_KIND, scope: `zz${RUN}`.slice(0, 32), payload: seeded?.payload ?? {} })
      .then(
        () => null,
        (error: unknown) => error,
      );
    expect(hasSqlState(refused, SQL_STATE.INSUFFICIENT_PRIVILEGE)).toBe(true);
    const leftBehind = await owner.query<{ n: number }[]>(
      `SELECT count(*)::int AS n FROM config.entry_version WHERE kind = $1 AND scope = $2`,
      [EMISSION_FACTOR_SET_CONFIG_KIND, `zz${RUN}`.slice(0, 32)],
    );
    expect(leftBehind[0].n).toBe(0);
  });

  it.each([
    ['a version written', `INSERT INTO config.entry_version (kind, scope, revision, state, payload) VALUES ($1, 'zz', 1, 'draft', '{}')`],
    ['a window opened', `INSERT INTO config.entry_schedule (kind, scope, validity, version_id) SELECT kind, 'zz', validity, version_id FROM config.entry_schedule WHERE kind = $1`],
    ['a window moved', `UPDATE config.entry_schedule SET validity = validity WHERE kind = $1`],
  ])('refuses the worker %s for a factor set, by the rule and not for want of a grant', async (_, statement) => {
    await expect(worker.query(statement, [EMISSION_FACTOR_SET_CONFIG_KIND])).rejects.toThrow(DOWNLOADS_ONLY);
  });

  it('refuses the worker a draft of any other kind changed', async () => {
    // A draft of a kind of this run's own: a published version refuses every change before this rule is asked.
    const kind = `worksheet_test_${RUN}`;
    const written = `INSERT INTO config.entry_version (kind, scope, revision, state, payload) VALUES ($1, 'md', 1, 'draft', '{}')`;
    await owner.query(written, [kind]);
    try {
      const change = worker.query(`UPDATE config.entry_version SET payload = '{"v":1}' WHERE kind = $1`, [kind]);
      await expect(change).rejects.toThrow(DOWNLOADS_ONLY);
    } finally {
      await owner.query(`DELETE FROM config.entry_version WHERE kind = $1`, [kind]);
    }
  });
});
