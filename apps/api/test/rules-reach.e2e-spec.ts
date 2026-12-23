import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { ConfigurationHistory } from '../src/infrastructure/configuration/configuration-history.service';
import { ApplicabilityReachQuestionRepository } from '../src/infrastructure/persistence/core/applicability-reach-question.repository';
import { OpenReportDirectoryRepository } from '../src/infrastructure/persistence/core/open-report-directory.repository';
import { WorkerTenantWork } from '../src/infrastructure/persistence/worker-tenant-work';
import { configureHttpApp } from '../src/main.http';
import { APPLICABILITY_REACH_REQUESTED } from '../src/modules/core/disclosure/constants/disclosure.constants';
import { ApplicabilityReachRequestedHandler } from '../src/modules/core/disclosure/consumers/applicability-reach-requested.handler';
import { DISCLOSURE_STATE } from '../src/modules/core/disclosure/models/disclosure-value.model';
import { ApplicabilityHistoryService } from '../src/modules/core/disclosure/services/applicability-history.service';
import { CountApplicabilityReach } from '../src/modules/core/disclosure/use-cases/count-applicability-reach.use-case';
import { FindObligedReports } from '../src/modules/core/disclosure/use-cases/find-obliged-reports';
import { ReadWizardStep } from '../src/modules/core/disclosure/use-cases/read-wizard-step.use-case';
import { ADMIN_ROLE } from '../src/modules/platform/admin/models/admin-session.model';
import { CONSOLE_ROLE } from '../src/modules/platform/admin/models/console-role.model';
import { RULE_REACH_READS, type RuleReachReads } from '../src/modules/platform/configuration/interfaces/rules-reach.interface';
import { asOrganization, connectAs, databaseNow, deleteApplicabilityReplacements } from './support/database';
import { openReport } from './support/opened-report';
import { cleanupSignedInAccounts, signInFreshAccount, type SignedInAccount } from './support/signed-in-account';
import { ADMIN_ORIGIN, cleanupSignedInOperators, signInOperator, type SignedInOperator } from './support/signed-in-operator';

/**
 * How many a change on A-05 reaches, said before it is confirmed (task 296; UX-123; `architecture.md` §12.5.6's
 * task-296 row). What only the stack can show: that each family's count reads the reports its notice would, across
 * organizations and through the logged role; that a threshold's is answered by the worker's role over the reports' own
 * answers; and that a preview refuses what its act refuses and puts nothing in force.
 *
 * **Every number is a difference.** The stack holds other suites' reports, so a count is taken, one report is changed
 * through the product, and the next count must differ by that report alone.
 */
const RUN = `${process.pid}-${Date.now()}`;
const RULES = '/api/v1/admin/rules';

interface Reach {
  readonly organizations: number;
  readonly reports: number;
}
interface Answer {
  readonly id: string | null;
  readonly reach: Reach | null;
}
interface RulesSet {
  readonly family: string;
  readonly scope: string;
  readonly nextRevision: number;
  readonly revisions: readonly { revision: number; validFrom: string | null; validTo: string | null; payload: Record<string, unknown> }[];
  readonly draft: { draftedAt: number } | null;
}

describe('how many a rules change reaches (task 296)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let application: DataSource;
  let analyst: DataSource;
  let worker: DataSource;
  let operator: SignedInOperator;
  let author: SignedInOperator;
  let company: SignedInAccount;
  let report: { organizationId: string; periodId: string; reportId: string };
  let since: Date;

  const http = () => request(app.getHttpServer());
  const as = (who: SignedInOperator, call: request.Test) => call.set(who.cookie).set('origin', ADMIN_ORIGIN);
  const sets = async () =>
    ((await as(operator, http().get(RULES)).expect(200)).body as { object: { sets: RulesSet[] } }).object.sets;
  const setOf = async (family: string, scope: string): Promise<RulesSet> => {
    const found = (await sets()).find((each) => each.family === family && each.scope === scope);
    if (found === undefined) throw new Error(`A-05 lists no ${family} set for ${scope}`);
    return found;
  };
  const readOf = (set: RulesSet) => ({ revisions: set.revisions.map((each) => each.revision), draftedAt: set.draft?.draftedAt ?? null });
  const answerOf = (response: request.Response) => (response.body as { object: Answer }).object;
  const detailOf = (response: request.Response) => (response.body as { detail: string }).detail;
  const preview = (path: string, body: object) => as(operator, http().post(`${RULES}/${path}`)).send(body);
  const reachRead = (id: string) => as(operator, http().get(`${RULES}/reach/${id}`));

  /** The set as it is in force, proposed again in its own window. */
  const again = async (family: string, scope: string, payload?: Record<string, unknown>) => {
    const set = await setOf(family, scope);
    const [inForce] = set.revisions;
    return { payload: payload ?? inForce.payload, validFrom: inForce.validFrom, validTo: inForce.validTo, read: readOf(set) };
  };
  /** The applicability rules in force with every threshold of 50 lowered to 20. */
  const lowered = async () => {
    const { rules } = (await setOf('applicability', 'vsme')).revisions[0].payload as { rules: { condition: Record<string, unknown> }[] };
    return { rules: rules.map((rule) => (rule.condition.threshold === '50' ? { ...rule, condition: { ...rule.condition, threshold: '20' } } : rule)) };
  };
  const answer = (value: Record<string, unknown>) =>
    http()
      .put(`/api/v1/reports/${report.reportId}/values`)
      .set(company.authorization)
      .send({ values: [{ ...value, state: DISCLOSURE_STATE.OK }] })
      .expect(200);
  const answerHeadcount = (value: string) => answer({ elementKey: 'NumberOfEmployees', valueNumeric: value });

  /** The worker by hand, as its own role: the job the question left, handed to the handler. */
  const countOnTheWorker = async (id: string) => {
    const [job] = await worker.query<{ payload: Record<string, unknown> }[]>(
      `SELECT payload FROM audit.outbox_event WHERE event_type = $1 AND idempotency_key = $2`,
      [APPLICABILITY_REACH_REQUESTED, `applicability-reach/${id}`],
    );
    await new ApplicabilityReachRequestedHandler(
      new CountApplicabilityReach(
        new ApplicabilityReachQuestionRepository(worker),
        new ApplicabilityHistoryService(new ConfigurationHistory(worker)),
        new FindObligedReports(new OpenReportDirectoryRepository(worker), app.get(ReadWizardStep), new WorkerTenantWork(worker)),
      ),
    ).handle(job.payload);
  };
  const thresholdReach = async (payload: Record<string, unknown>): Promise<Reach> => {
    const asked = answerOf(await preview('applicability/vsme/preview', await again('applicability', 'vsme', payload)).expect(200));
    if (asked.id === null) throw new Error('a threshold’s count was not left to the worker');
    expect(asked.reach).toBeNull();
    expect(answerOf(await reachRead(asked.id).expect(200))).toEqual({ id: asked.id, reach: null });
    await countOnTheWorker(asked.id);
    const { id, reach } = answerOf(await reachRead(asked.id).expect(200));
    if (reach === null) throw new Error('the worker answered and the console reads no number');
    expect(id).toBe(asked.id);
    return reach;
  };
  const less = (reach: Reach): Reach => ({ organizations: reach.organizations - 1, reports: reach.reports - 1 });

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-rules-reach-owner');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-rules-reach-app');
    analyst = await connectAs('DB_ADMIN_RO_USER', 'DB_ADMIN_RO_PASSWORD', 'easyesg-rules-reach-analyst');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-rules-reach-worker');
    since = await databaseNow(owner);
    const server = app.getHttpServer();
    operator = await signInOperator({ server, application, email: `reach-pa-${RUN}@easyesg.md`, role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR, consoleRoles: [CONSOLE_ROLE.OPERATIONS] });
    author = await signInOperator({ server, application, email: `reach-author-${RUN}@easyesg.md`, role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR, consoleRoles: [CONSOLE_ROLE.CONTENT_AUTHOR] });
    company = await signInFreshAccount({ server, worker, email: `reach-${RUN}@reach.test` });
    report = await openReport({ server, administrator: company, name: `Atingere ${RUN}`, fiscalYear: 2026 });
  }, 180_000);

  afterAll(async () => {
    if (owner?.isInitialized) {
      await deleteApplicabilityReplacements({ owner, since });
      await owner.query(`DELETE FROM config.applicability_reach_count WHERE requested_at >= $1`, [since]);
      if (report !== undefined) {
        await owner.query(`DELETE FROM audit.outbox_event WHERE organization_id = $1`, [report.organizationId]);
        // Runs carry no DELETE policy, so FORCE is lifted inside the cleanup's transaction, as the calculator's suite does.
        await asOrganization(owner, report.organizationId, async (run) => {
          for (const table of ['core.calc_input', 'core.calc_result', 'core.calc_run', 'core.calc_source']) {
            await run(`ALTER TABLE ${table} NO FORCE ROW LEVEL SECURITY`);
            await run(`DELETE FROM ${table} WHERE organization_id = $1`, [report.organizationId]);
            await run(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
          }
          await run(`DELETE FROM core.organization WHERE id = $1`, [report.organizationId]);
        });
      }
    }
    await cleanupSignedInOperators({ owner });
    await cleanupSignedInAccounts({ owner });
    await app?.close();
    for (const source of [owner, application, analyst, worker]) {
      if (source?.isInitialized) await source.destroy();
    }
  });

  it('counts a threshold’s on the worker, over the reports’ own answers, and tells the number and nothing else', async () => {
    const proposed = await lowered();
    // 40 employees: below 50 and above 20, so the lower threshold obliges this report; 10 is below either.
    await answerHeadcount('40');
    const obliged = await thresholdReach(proposed);
    await answerHeadcount('10');
    expect(await thresholdReach(proposed)).toEqual(less(obliged));
    // The rules in force proposed again judge every report as they do.
    expect(await thresholdReach({ ...(await setOf('applicability', 'vsme')).revisions[0].payload })).toEqual({ organizations: 0, reports: 0 });
  });

  it('counts a factor set’s at once: the open reports last calculated with it, from the day it leaves', async () => {
    const path = 'factor_set/md/preview';
    const before = answerOf(await preview(path, await again('factor_set', 'md')).expect(200));
    expect(before.id).toBeNull();
    // A line is entered at a site the report discloses, and an organization is founded with none.
    await answer({ elementKey: 'CityOfSite', ordinal: 0, valueText: 'Cahul' });
    await http()
      .put(`/api/v1/reports/${report.reportId}/calculator/sources/${randomUUID()}`)
      .set(company.authorization)
      .send({ siteOrdinal: 0, sourceKey: 'natural_gas', quantity: '500', unitCode: 'm3' })
      .expect(200);
    await http().post(`/api/v1/reports/${report.reportId}/calculator/runs`).set(company.authorization).expect(201);
    const after = answerOf(await preview(path, await again('factor_set', 'md')).expect(200));
    if (after.reach === null) throw new Error('a factor set’s reach was left uncounted');
    expect(before.reach).toEqual(less(after.reach));

    // A set that only ends on a day reaches the reports whose period starts from it.
    const reads = app.get<RuleReachReads>(RULE_REACH_READS, { strict: false });
    const [{ revision }] = (await setOf('factor_set', 'md')).revisions;
    const from = (periodsFrom: string) => reads.onFactorSet({ country: 'md', revision, periodsFrom, requesterId: operator.accountId });
    const [fromItsFirstDay, fromTheNext] = [await from('2026-01-01'), await from('2026-01-02')];
    expect(fromTheNext).toEqual(less(fromItsFirstDay));

    // A window nothing is in force for takes nothing out of it.
    const free = { ...(await again('factor_set', 'md')), validFrom: '2090-01-01', validTo: '2091-01-01' };
    expect(answerOf(await preview(path, free).expect(200))).toEqual({ id: null, reach: { organizations: 0, reports: 0 } });
  });

  it('counts a way back as the publication of the revision before it, and refuses one with none', async () => {
    const before = await setOf('applicability', 'vsme');
    const [inForce] = before.revisions;
    await answerHeadcount('40');
    // Read before the request is made: a supertest call opens the server it is built on, and the first to finish closes it.
    const lower = await again('applicability', 'vsme', await lowered());
    await as(operator, http().put(`${RULES}/applicability/vsme`)).send(lower).expect(200);
    try {
      const asked = answerOf(await preview('applicability/vsme/reversion/preview', { revision: before.nextRevision }).expect(200));
      if (asked.id === null) throw new Error('a threshold’s count was not left to the worker');
      const [question] = await worker.query<{ leaving_revision: number; proposed: unknown }[]>(
        `SELECT leaving_revision, proposed FROM config.applicability_reach_count WHERE id = $1`,
        [asked.id],
      );
      expect(question).toEqual({ leaving_revision: before.nextRevision, proposed: inForce.payload });
      await countOnTheWorker(asked.id);
      expect(answerOf(await reachRead(asked.id).expect(200)).reach?.reports).toBeGreaterThan(0);
    } finally {
      await as(operator, http().post(`${RULES}/applicability/vsme/reversion`)).send({ revision: before.nextRevision }).expect(200);
    }
    await preview('applicability/vsme/reversion/preview', { revision: before.nextRevision }).expect(409);
    expect((await setOf('applicability', 'vsme')).revisions.map((each) => each.revision)).toEqual([inForce.revision]);
  });

  it('refuses what the publication would refuse, in its words, and leaves no question, no change and no log row', async () => {
    const before = await sets();
    const [{ asked }] = await owner.query<{ asked: number }[]>(`SELECT count(*)::int AS asked FROM config.applicability_reach_count`);
    const factors = await again('factor_set', 'md');
    const thresholds = await again('applicability', 'vsme');

    await preview('applicability/vsme/preview', { ...thresholds, payload: { rules: [{ elements: [], condition: {} }] } }).expect(400);
    await preview('applicability/vsme/preview', { ...thresholds, validFrom: '2027-01-01' }).expect(400);
    await preview('applicability/vsme/preview', { ...thresholds, read: { revisions: [9999], draftedAt: null } }).expect(409);
    const overlap = { ...factors, validFrom: '2026-07-01', validTo: null };
    const refused = await preview('factor_set/md/preview', overlap).expect(409);
    const published = await as(operator, http().put(`${RULES}/factor_set/md`)).send(overlap).expect(409);
    expect(detailOf(refused)).toBe(detailOf(published));
    await preview('emission/md/preview', factors).expect(404);
    await preview('emission/md/reversion/preview', { revision: 1 }).expect(404);
    await reachRead(randomUUID()).expect(404);

    expect(await sets()).toEqual(before);
    const [after] = await owner.query<{ asked: number }[]>(`SELECT count(*)::int AS asked FROM config.applicability_reach_count`);
    expect(after.asked).toBe(asked);
    // The one publication and its way back, by the case above; no preview is an action on A-08's log.
    const actions = await analyst.query<{ action: string }[]>(
      `SELECT action FROM audit.system_audit_log WHERE actor_id = $1 AND action LIKE 'admin.rules.%' ORDER BY occurred_at`,
      [operator.accountId],
    );
    expect(actions.map((row) => row.action)).toEqual(['admin.rules.published', 'admin.rules.reverted']);
  });

  it('counts every open report for the validation rules, without a deleted one, and records who looked across organizations', async () => {
    const path = 'validation_rules/vsme/preview';
    const before = answerOf(await preview(path, await again('validation_rules', 'vsme')).expect(200)).reach;
    if (before === null) throw new Error('the validation rules’ reach was left uncounted');
    await http().delete(`/api/v1/reports/${report.reportId}`).set(company.authorization).expect(204);
    expect(answerOf(await preview(path, await again('validation_rules', 'vsme')).expect(200)).reach).toEqual(less(before));

    const looked = await analyst.query<{ purpose: string; organization_id: string | null }[]>(
      `SELECT DISTINCT purpose, organization_id FROM audit.support_access_log WHERE requester_id = $1 AND purpose = 'rules_publication'`,
      [operator.accountId],
    );
    expect(looked).toEqual([{ purpose: 'rules_publication', organization_id: null }]);
  });

  it('keeps a question for a day, and lets the worker answer it but not change it', async () => {
    const kept = answerOf(await preview('applicability/vsme/preview', await again('applicability', 'vsme')).expect(200)).id;
    const old = answerOf(await preview('applicability/vsme/preview', await again('applicability', 'vsme')).expect(200)).id;
    if (kept === null || old === null) throw new Error('a threshold’s count was not left to the worker');
    await owner.query(`UPDATE config.applicability_reach_count SET requested_at = now() - interval '25 hours' WHERE id = $1`, [old]);
    await preview('applicability/vsme/preview', await again('applicability', 'vsme')).expect(200);
    await reachRead(old).expect(404);
    await reachRead(kept).expect(200);
    // The job of a question removed meanwhile finds nothing to answer, and does not fail.
    await countOnTheWorker(old);

    await expect(worker.query(`UPDATE config.applicability_reach_count SET proposed = '{}' WHERE id = $1`, [kept])).rejects.toThrow(/permission denied/u);
    await expect(application.query(`UPDATE config.applicability_reach_count SET reports = 1 WHERE id = $1`, [kept])).rejects.toThrow(/permission denied/u);
  });

  it('refuses an operator whose roles hold no rules permission', async () => {
    for (const call of [
      () => http().post(`${RULES}/applicability/vsme/preview`).send({}),
      () => http().post(`${RULES}/applicability/vsme/reversion/preview`).send({}),
      () => http().get(`${RULES}/reach/${randomUUID()}`),
    ]) {
      await as(author, call()).expect(403);
    }
  });
});
