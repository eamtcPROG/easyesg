import { randomUUID } from 'node:crypto';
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
import { asOrganization, connectAs } from './support/database';
import { ADMIN_ORIGIN, cleanupSignedInOperators, signInOperator, type SignedInOperator } from './support/signed-in-operator';

const RUN = `${process.pid}-${Date.now()}`;
/**
 * Two organizations no other suite meters, and a March no other run writes into — so every figure is exact. **The stream
 * cannot be deleted** (DR-6), so a fixed month would hold every earlier run's events too: each run takes a year of its
 * own past the partitions made ahead, which the default partition holds.
 */
const ORG_X = randomUUID();
const ORG_Y = randomUUID();
const YEAR = 2100 + (Date.now() % 800);
const MARCH = { from: `${YEAR}-03-01`, to: `${YEAR}-03-31` };
const at = (day: number) => `${YEAR}-03-${String(day).padStart(2, '0')}T10:00:00+02`;
const HOUR = 3_600_000;

interface Figure {
  value: number | null;
  contributing: number;
  lowConfidence: boolean;
}
interface Read {
  period: { from: string; to: string };
  options: { plans: { key: string; label: string }[]; locales: { key: string; label: string }[]; legalForms: { key: string; label: string }[] };
  completingOrganizations: Figure;
  exportsByFormat: { pdf: number; xlsx: number; contributing: number; lowConfidence: boolean };
  averageCompletionMs: Figure;
  exportUsageRate: Figure;
  funnel: { step: string; reached: number; completed: number; stalled: number; medianMs: number | null; supportTickets: number | null; contributing: number; lowConfidence: boolean }[];
  ruleFirings: { name: string; firings: number; contributing: number; lowConfidence: boolean }[];
}

/**
 * A-06's read and export over real HTTP (task 69; UC-83, UC-84; FR-83; `architecture.md` §12.5.6's task-69 row). The
 * events are written straight into the stream for two organizations in a March of the run's own, as the writers would leave them, so
 * what is under test is the read: each figure's definition (182/54), the funnel's cohort and the rule firings (rows (2),
 * (4)), the segment and the plan filter (row (7)), the confidence mark (182/55), the period's refusal, the CSV and its
 * row in the system audit log (182/56), and `metrics.read` (row (6)). The stream is append-only, so the events stay.
 */
describe('A-06, the adoption metrics (task 69)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let application: DataSource;
  let analyst: DataSource;
  let operator: SignedInOperator;
  let author: SignedInOperator;
  const reportOne = randomUUID();
  const reportTwo = randomUUID();

  const http = () => request(app.getHttpServer());
  const as = (who: SignedInOperator, call: request.Test) => call.set(who.cookie).set('origin', ADMIN_ORIGIN);
  const read = async (query: Record<string, string> = MARCH): Promise<Read> =>
    ((await as(operator, http().get('/api/v1/admin/metrics').query(query)).expect(200)).body as { object: Read }).object;

  /** One event as its writer would leave it, in its organization's transaction. */
  const meter = (organizationId: string, event: Record<string, string | number | null>) =>
    asOrganization(owner, organizationId, (run) => {
      const columns = ['organization_id', ...Object.keys(event)];
      const values = [organizationId, ...Object.values(event)];
      return run(
        `INSERT INTO audit.metering_event (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`,
        values,
      );
    });

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-adoption-metrics-owner');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-adoption-metrics-app');
    analyst = await connectAs('DB_ADMIN_RO_USER', 'DB_ADMIN_RO_PASSWORD', 'easyesg-adoption-metrics-analyst');
    const server = app.getHttpServer();
    operator = await signInOperator({ server, application, email: `metrics-ops-${RUN}@easyesg.md`, role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR, consoleRoles: [CONSOLE_ROLE.OPERATIONS] });
    author = await signInOperator({ server, application, email: `metrics-author-${RUN}@easyesg.md`, role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR, consoleRoles: [CONSOLE_ROLE.CONTENT_AUTHOR] });

    const x = { interface_locale: 'ro', legal_form: 'srl', report_scope: 'basic' };
    const y = { interface_locale: 'ru', legal_form: 'sa', report_scope: 'basic' };
    const one = { ...x, report_id: reportOne };
    // Report one, organization X: answered on the 2nd, B1 complete on the 3rd, ready on the 4th, a PDF on the 5th and
    // an Excel file on the 6th; three findings of one rule on the 4th; a ticket about B1 on the 7th.
    await meter(ORG_X, { ...one, action: 'report.first_value_saved', quantity: 1, event_key: `report.first_value_saved/${reportOne}`, occurred_at: at(2) });
    await meter(ORG_X, { ...one, action: 'report.module_reached', quantity: 1, module_key: 'B1', event_key: `report.module_reached/${reportOne}/B1`, occurred_at: at(2) });
    await meter(ORG_X, { ...one, interface_locale: null, action: 'report.module_completed', quantity: 1, module_key: 'B1', event_key: `report.module_completed/${reportOne}/B1`, occurred_at: at(3) });
    await meter(ORG_X, { ...one, action: 'report.ready_to_file', quantity: 1, event_key: `report.ready_to_file/${reportOne}`, occurred_at: at(4) });
    await meter(ORG_X, { ...one, action: 'validation.rule_fired', quantity: 3, rule_key: 'b1-entity-idno', event_key: `validation.rule_fired/${reportOne}/1/b1-entity-idno`, occurred_at: at(4) });
    await meter(ORG_X, { ...one, action: 'report.export_completed', quantity: 1, export_format: 'pdf', event_key: `report.export_completed/${randomUUID()}`, occurred_at: at(5) });
    await meter(ORG_X, { ...one, action: 'report.export_completed', quantity: 1, export_format: 'xlsx', event_key: `report.export_completed/${randomUUID()}`, occurred_at: at(6) });
    await meter(ORG_X, { ...x, action: 'support.request_received', quantity: 1, module_key: 'B1', event_key: `support.request_received/SR-${RUN}`, occurred_at: at(7) });
    // Report two, organization Y: B1 reached on the 10th and never completed.
    await meter(ORG_Y, { ...y, report_id: reportTwo, action: 'report.module_reached', quantity: 1, module_key: 'B1', event_key: `report.module_reached/${reportTwo}/B1`, occurred_at: at(10) });
  }, 180_000);

  afterAll(async () => {
    await cleanupSignedInOperators({ owner });
    await app?.close();
    for (const source of [owner, application, analyst]) if (source?.isInitialized) await source.destroy();
  });

  it('reads FR-83’s four figures over the period, each with its contributing organizations', async () => {
    const metrics = await read();
    expect(metrics.period).toEqual(MARCH);
    expect(metrics.completingOrganizations).toEqual({ value: 1, contributing: 1, lowConfidence: true });
    expect(metrics.exportsByFormat).toEqual({ pdf: 1, xlsx: 1, contributing: 1, lowConfidence: true });
    // From the first value on the 2nd to the first export on the 5th — the second export does not move it.
    expect(metrics.averageCompletionMs).toEqual({ value: 72 * HOUR, contributing: 1, lowConfidence: true });
    expect(metrics.exportUsageRate).toEqual({ value: 0.5, contributing: 1, lowConfidence: true });
  });

  it('reads the funnel: B1 reached by both, completed by one in a day, with its ticket; review from ready to export', async () => {
    const { funnel } = await read();
    expect(funnel.map((row) => row.step)).toEqual(['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11', 'review']);
    expect(funnel[0]).toEqual({ step: 'B1', reached: 2, completed: 1, stalled: 1, medianMs: 24 * HOUR, supportTickets: 1, contributing: 2, lowConfidence: true });
    expect(funnel[1]).toMatchObject({ step: 'B2', reached: 0, completed: 0, supportTickets: 0 });
    expect(funnel.at(-1)).toEqual({ step: 'review', reached: 1, completed: 1, stalled: 0, medianMs: 24 * HOUR, supportTickets: null, contributing: 1, lowConfidence: true });
  });

  it('names a rule firing by its field and its check, never by its id', async () => {
    const { ruleFirings } = await read();
    const firing = ruleFirings.find((candidate) => candidate.firings === 3);
    expect(firing).toMatchObject({ firings: 3, contributing: 1, lowConfidence: true });
    expect(firing?.name).toContain('—');
    expect(firing?.name).not.toContain('b1-entity-idno');
  });

  it('narrows to a segment, offers the period’s own, and offers no plan alone while billing answers none', async () => {
    const all = await read();
    expect(all.options.locales.map((option) => option.key)).toEqual(expect.arrayContaining(['ro', 'ru']));
    expect(all.options.legalForms.map((option) => option.key)).toEqual(expect.arrayContaining(['sa', 'srl']));
    expect(all.options.plans.map((option) => option.key)).toEqual(['none']);
    expect(all.options.plans[0]?.label).not.toBe('none');

    const russian = await read({ ...MARCH, locale: 'ru' });
    expect(russian.completingOrganizations.value).toBe(0);
    expect(russian.funnel[0]).toMatchObject({ step: 'B1', reached: 1, completed: 0, stalled: 1 });

    const noPlan = await read({ ...MARCH, plan: 'none' });
    expect(noPlan.funnel[0]?.reached).toBe(2);
    const otherPlan = await read({ ...MARCH, plan: 'pro' });
    expect(otherPlan.funnel[0]?.reached).toBe(0);
  });

  it('refuses a period that is not one', async () => {
    const backwards = await as(operator, http().get('/api/v1/admin/metrics').query({ from: MARCH.to, to: MARCH.from })).expect(400);
    expect((backwards.body as { type: string }).type).toBe(problemTypeUri(ProblemType.ValidationFailed));
    await as(operator, http().get('/api/v1/admin/metrics').query({ from: MARCH.from })).expect(400);
  });

  it('exports the filtered figures as a CSV with their marks, and records the export in the system audit log', async () => {
    const exported = await as(operator, http().get('/api/v1/admin/metrics/export').query(MARCH)).expect(200);
    expect(exported.headers['content-type']).toMatch(/^text\/csv/);
    expect(exported.headers['content-disposition']).toBe(`attachment; filename="adoption-metrics-${YEAR}-03-01-${YEAR}-03-31.csv"`);
    const lines = exported.text.trimEnd().split('\r\n');
    expect(lines[0]?.split(',')).toHaveLength(11);
    expect(lines.slice(1).every((line) => line.startsWith(`${YEAR}-03-01,${YEAR}-03-31,`))).toBe(true);
    expect(lines.length).toBeGreaterThan(12 * 4);

    const [row] = await analyst.query<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM audit.system_audit_log WHERE action = 'admin.metrics.exported' AND actor_id = $1`,
      [operator.accountId],
    );
    expect(row?.count).toBe(1);
  });

  it('is refused to an operator whose roles do not hold metrics.read', async () => {
    await as(author, http().get('/api/v1/admin/metrics')).expect(403);
    await as(author, http().get('/api/v1/admin/metrics/export')).expect(403);
  });
});
