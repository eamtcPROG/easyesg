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
import { ADMIN_ROLE } from '../src/modules/platform/admin/models/admin-session.model';
import { CONSOLE_ROLE } from '../src/modules/platform/admin/models/console-role.model';
import { AUDIT_ACTION } from '../src/modules/platform/audit/models/audit-action.model';
import {
  PLATFORM_STATUS_CONFIG_KIND,
  PLATFORM_STATUS_CONFIG_SCOPE,
} from '../src/modules/platform/support/constants/platform-status.constants';
import { connectAs } from './support/database';
import {
  ADMIN_ORIGIN,
  cleanupSignedInOperators,
  signInOperator,
  type SignedInOperator,
} from './support/signed-in-operator';
import { restoreSlot, snapshotSlot, type SlotSnapshot } from './support/configuration-slot';

/**
 * A-24 and S-32's read over real HTTP (task 233; `architecture.md` §12.5.6's task-233 row): a publication attributed to
 * the operator, logged, and reported to a reader with no session with no redeploy — the message in the language asked or
 * Romanian's, the window until it ends — a stale publication refused, the refusals an operator can act on, and the
 * permission Operations holds and the content team does not.
 *
 * **What it needs and does not create**: a readable status in force, which `pretest:e2e`'s `config:seed` publishes from
 * `config/seed/platform-status.global.json`. The answer with none readable is the service's, reached only by a payload
 * the store refuses to publish.
 */
const RUN = `${process.pid}-${Date.now()}`;
const address = (label: string) => `platform-status-${label}-${RUN}@easyesg.md`;

const HOUR = 3_600_000;

interface StatusRecord {
  state: string | null;
  messages: Record<string, string>;
  maintenance: { startsAt: number; endsAt: number } | null;
  revision: number;
  changedByEmail: string | null;
  changedAt: number | null;
}

describe('the platform’s status from the console and in the help centre (A-24, S-32; task 233)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let application: DataSource;
  let adminReader: DataSource;
  let operations: SignedInOperator;
  let contentTeam: SignedInOperator;
  let slot: SlotSnapshot | undefined;

  const http = () => request(app.getHttpServer());
  const as = (operator: SignedInOperator, call: request.Test) => call.set(operator.cookie).set('origin', ADMIN_ORIGIN);

  const record = async (): Promise<StatusRecord> =>
    ((await as(operations, http().get('/api/v1/admin/platform-status')).expect(200)).body as { object: StatusRecord })
      .object;

  const publish = (body: Record<string, unknown>) =>
    as(operations, http().post('/api/v1/admin/platform-status/publication')).send(body);

  const served = async (locale: string) =>
    ((await http().get(`/api/v1/platform-status?locale=${locale}`).expect(200)).body as { object: Record<string, unknown> })
      .object;

  const problemType = (response: request.Response): string => (response.body as { type: string }).type;

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    slot = await snapshotSlot(app, { kind: PLATFORM_STATUS_CONFIG_KIND, scope: PLATFORM_STATUS_CONFIG_SCOPE });

    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-platform-status-owner');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-platform-status-app');
    adminReader = await connectAs('DB_ADMIN_RO_USER', 'DB_ADMIN_RO_PASSWORD', 'easyesg-platform-status-ro');

    operations = await signInOperator({
      server: app.getHttpServer(),
      application,
      email: address('ops'),
      role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
      consoleRoles: [CONSOLE_ROLE.OPERATIONS],
    });
    contentTeam = await signInOperator({
      server: app.getHttpServer(),
      application,
      email: address('content'),
      role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
      consoleRoles: [CONSOLE_ROLE.CONTENT_AUTHOR, CONSOLE_ROLE.CONTENT_PUBLISHER],
    });
  }, 60_000);

  afterAll(async () => {
    // What the store held before this suite, under its own publisher (task 172) — the seed only where nothing was.
    const seed = JSON.parse(
      readFileSync(resolve(__dirname, '../../../config/seed/platform-status.global.json'), 'utf8'),
    ) as Record<string, unknown>;
    if (app !== undefined && slot !== undefined) await restoreSlot(app, slot, seed);

    if (owner !== undefined) await cleanupSignedInOperators({ owner });
    await app?.close();
    await owner?.destroy();
    await application?.destroy();
    await adminReader?.destroy();
  });

  it('publishes a status attributed to the operator, logs it, and the help centre reports it with no redeploy', async () => {
    const before = await record();
    const startsAt = Date.now() + 24 * HOUR;
    const endsAt = startsAt + 2 * HOUR;

    const published = await publish({
      state: 'degraded',
      messages: { ro: `  Exporturile întârzie ${RUN}. `, en: `Exports are slow ${RUN}.`, ru: '   ' },
      maintenance: { startsAt, endsAt },
      revision: before.revision,
    }).expect(201);
    const publication = (published.body as { object: { id: string; revision: number } }).object;

    expect(publication.revision).toBe(before.revision + 1);
    expect(await record()).toMatchObject({
      state: 'degraded',
      messages: { ro: `Exporturile întârzie ${RUN}.`, en: `Exports are slow ${RUN}.` },
      maintenance: { startsAt, endsAt },
      revision: before.revision + 1,
      changedByEmail: operations.email,
    });

    const english = await served('en');
    expect(english).toMatchObject({
      state: 'degraded',
      message: `Exports are slow ${RUN}.`,
      messageLocale: 'en',
      maintenance: { startsAt, endsAt },
    });
    expect(english.publishedAt).toEqual(expect.any(Number));
    // Russian was left blank, so its reader is served Romanian, marked as Romanian.
    expect(await served('ru')).toMatchObject({ message: `Exporturile întârzie ${RUN}.`, messageLocale: 'ro' });

    const rows = await adminReader.query<{ action: string; actor_id: string }[]>(
      `SELECT action, actor_id FROM audit.system_audit_log WHERE target_id = $1`,
      [publication.id],
    );
    expect(rows).toEqual([{ action: AUDIT_ACTION.ADMIN_PLATFORM_STATUS_PUBLISHED, actor_id: operations.accountId }]);
  });

  it('reports no message and no window where none was published', async () => {
    const current = await record();
    await publish({ state: 'outage', messages: {}, maintenance: null, revision: current.revision }).expect(201);

    expect(await served('ro')).toMatchObject({ state: 'outage', message: null, messageLocale: null, maintenance: null });
  });

  it('refuses a publication made against a revision no longer in force, and publishes nothing', async () => {
    const current = await record();

    const refused = await publish({
      state: 'operational',
      messages: {},
      maintenance: null,
      revision: current.revision - 1,
    }).expect(409);

    // The wire literal, on purpose: A-24's conflict state branches on `@easyesg/contracts`' copy of this URI.
    expect(problemType(refused)).toBe('https://easyesg.md/problems/platform-status-changed');
    expect((await record()).revision).toBe(current.revision);
  });

  it('refuses what the card could not state, naming the fault, and a publication identical to what is in force', async () => {
    const current = await record();

    const noRomanian = await publish({
      state: 'degraded',
      messages: { en: 'Slow.' },
      maintenance: null,
      revision: current.revision,
    }).expect(400);
    expect(problemType(noRomanian)).toBe(problemTypeUri(ProblemType.ValidationFailed));
    expect((noRomanian.body as { fault?: string }).fault).toBe('message_source_missing');

    const over = await publish({
      state: 'degraded',
      messages: {},
      maintenance: { startsAt: Date.now() - 3 * HOUR, endsAt: Date.now() - HOUR },
      revision: current.revision,
    }).expect(400);
    expect((over.body as { fault?: string }).fault).toBe('maintenance_over');

    // A message is left out or a string — `null` is refused at the body, never read as no message (Stage 4's review).
    const nullMessage = await publish({
      state: 'degraded',
      messages: { ro: null },
      maintenance: null,
      revision: current.revision,
    }).expect(400);
    expect(problemType(nullMessage)).toBe(problemTypeUri(ProblemType.ValidationFailed));

    const unchanged = await publish({
      state: current.state,
      messages: current.messages,
      maintenance: current.maintenance,
      revision: current.revision,
    }).expect(409);
    expect(problemType(unchanged)).toBe(problemTypeUri(ProblemType.Conflict));
    expect((await record()).revision).toBe(current.revision);
  });

  it('is refused to a Platform Administrator holding only the content roles', async () => {
    const response = await as(contentTeam, http().get('/api/v1/admin/platform-status')).expect(403);
    expect(problemType(response)).toBe(problemTypeUri(ProblemType.InsufficientRole));
  });
});
