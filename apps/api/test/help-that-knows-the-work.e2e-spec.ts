import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { ProblemType, problemTypeUri } from '../src/app/filters/problem-types';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { configureHttpApp } from '../src/main.http';
import { DISCLOSURE_STATE } from '../src/modules/core/disclosure/models/disclosure-value.model';
import { asOrganization, connectAs } from './support/database';
import { openReport } from './support/opened-report';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';

const RUN = `${process.pid}-${Date.now()}`;
const SAVED = '/api/v1/account/saved-articles';
/** A B1 field the wizard writes as text, and the B3 figure the energy article names. */
const B1_FIELD = 'Assets';
const B3_FIELD = 'GrossScope1GreenhouseGasEmissions';

/**
 * Help that knows the work, over real HTTP and the real tables (task 235; `architecture.md` §12.5.6's task-235 row):
 * where an article's fields stand in a report — rows (4) — and the articles an account saved — rows (5), (6).
 *
 * **What it needs and does not create**: the starter help library and the registered taxonomy, which `pretest:e2e`'s
 * `config:seed` publishes. **What it leaves**: nothing — its two accounts are its own, their saved rows go with them
 * by the key's cascade, and its two organizations are deleted as the owner.
 */
describe('help that knows the work (task 235)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let worker: DataSource;
  let ana: SignedInAccount;
  let ion: SignedInAccount;
  let anaReport: { organizationId: string; reportId: string };
  let ionReport: { organizationId: string; reportId: string };
  let articles: string[];

  const http = () => request(app.getHttpServer());
  const objectsOf = <T>(response: request.Response): T[] => (response.body as { objects: T[] }).objects;
  const savedBy = async (account: SignedInAccount) =>
    objectsOf<{ key: string; savedAt: number }>(await http().get(SAVED).set(account.authorization).expect(200));

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-help-work-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-help-work-worker');

    const server = app.getHttpServer();
    ana = await signInFreshAccount({ server, worker, email: `ana-${RUN}@help-work.test` });
    ion = await signInFreshAccount({ server, worker, email: `ion-${RUN}@help-work.test` });
    anaReport = await openReport({ server, administrator: ana, name: `Ajutor Ana ${RUN}`, fiscalYear: 2026 });
    ionReport = await openReport({ server, administrator: ion, name: `Ajutor Ion ${RUN}`, fiscalYear: 2026 });

    const library = await http().get('/api/v1/content/help/articles?locale=ro').expect(200);
    articles = objectsOf<{ key: string }>(library).map((article) => article.key);
  }, 120_000);

  afterAll(async () => {
    if (owner?.isInitialized) {
      for (const organizationId of [anaReport?.organizationId, ionReport?.organizationId]) {
        if (organizationId === undefined) continue;
        await owner.query(`DELETE FROM audit.outbox_event WHERE organization_id = $1`, [organizationId]);
        await asOrganization(owner, organizationId, (run) =>
          run(`DELETE FROM core.organization WHERE id = $1`, [organizationId]),
        );
      }
    }
    await cleanupSignedInAccounts({ owner });
    await app?.close();
    for (const source of [owner, worker]) if (source?.isInitialized) await source.destroy();
  });

  describe('where an article’s fields stand in a report', () => {
    const standings = (account: SignedInAccount, reportId: string, elements: string) =>
      http().get(`/api/v1/reports/${reportId}/field-standings`).query({ elements }).set(account.authorization);

    it('answers each field the report presents, on the step presenting it, answered once a value is written', async () => {
      const before = objectsOf(await standings(ana, anaReport.reportId, `${B3_FIELD},${B1_FIELD},NoSuchField`).expect(200));
      expect(before).toEqual([
        { elementKey: B3_FIELD, module: 'B3', dimensionKey: '', ordinal: 0, answered: false },
        { elementKey: B1_FIELD, module: 'B1', dimensionKey: '', ordinal: 0, answered: false },
      ]);

      await http()
        .put(`/api/v1/reports/${anaReport.reportId}/values`)
        .set(ana.authorization)
        .send({ values: [{ elementKey: B1_FIELD, valueNumeric: '1000', state: DISCLOSURE_STATE.OK }] })
        .expect(200);

      const after = objectsOf(await standings(ana, anaReport.reportId, `${B1_FIELD},${B3_FIELD}`).expect(200));
      expect(after).toEqual([
        { elementKey: B1_FIELD, module: 'B1', dimensionKey: '', ordinal: 0, answered: true },
        { elementKey: B3_FIELD, module: 'B3', dimensionKey: '', ordinal: 0, answered: false },
      ]);
    });

    it('answers nothing for no field asked, and refuses another organization’s report as no report', async () => {
      expect(objectsOf(await standings(ana, anaReport.reportId, '').expect(200))).toEqual([]);

      const refused = await standings(ana, ionReport.reportId, B1_FIELD).expect(404);
      expect((refused.body as { type: string }).type).toBe(problemTypeUri(ProblemType.NotFound));
    });
  });

  describe('the articles an account saved', () => {
    it('saves and unsaves an article in force for the session’s account alone, newest first, idempotently', async () => {
      const [first, second] = articles;
      await expect(savedBy(ana)).resolves.toEqual([]);

      await http().put(`${SAVED}/${first}`).set(ana.authorization).expect(204);
      await http().put(`${SAVED}/${second}`).set(ana.authorization).expect(204);
      await http().put(`${SAVED}/${first}`).set(ana.authorization).expect(204);

      const saved = await savedBy(ana);
      expect(saved.map((article) => article.key)).toEqual([second, first]);
      expect(saved.every((article) => typeof article.savedAt === 'number')).toBe(true);
      await expect(savedBy(ion)).resolves.toEqual([]);

      await http().delete(`${SAVED}/${second}`).set(ana.authorization).expect(204);
      await http().delete(`${SAVED}/${second}`).set(ana.authorization).expect(204);
      expect((await savedBy(ana)).map((article) => article.key)).toEqual([first]);
    });

    it('refuses an article not in force, and a caller with no session', async () => {
      const refused = await http().put(`${SAVED}/no-such-article`).set(ion.authorization).expect(404);
      expect((refused.body as { type: string }).type).toBe(problemTypeUri(ProblemType.NotFound));
      await expect(savedBy(ion)).resolves.toEqual([]);

      await http().get(SAVED).expect(401);
      await http().put(`${SAVED}/${articles[0]}`).expect(401);
    });

    it('goes with the account, by the key’s cascade', async () => {
      await http().put(`${SAVED}/${articles[0]}`).set(ion.authorization).expect(204);
      const rows = () =>
        owner.query<{ n: number }[]>(`SELECT count(*)::int AS n FROM identity.saved_help_article WHERE account_id = $1`, [
          ion.accountId,
        ]);
      expect((await rows())[0].n).toBe(1);

      const columns = await owner.query<{ column_name: string }[]>(
        `SELECT column_name FROM information_schema.columns
          WHERE table_schema = 'identity' AND table_name = 'saved_help_article' ORDER BY ordinal_position`,
      );
      expect(columns.map((column) => column.column_name)).toEqual(['account_id', 'article_key', 'saved_at']);

      const constraint = await owner.query<{ action: string }[]>(
        `SELECT confdeltype AS action FROM pg_constraint
          WHERE conrelid = 'identity.saved_help_article'::regclass AND contype = 'f'`,
      );
      expect(constraint).toEqual([{ action: 'c' }]);
    });
  });
});
