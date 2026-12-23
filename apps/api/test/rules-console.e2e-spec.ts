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
import { connectAs, databaseNow, deleteApplicabilityReplacements } from './support/database';
import { ADMIN_ORIGIN, cleanupSignedInOperators, signInOperator, type SignedInOperator } from './support/signed-in-operator';

/**
 * A-05 over real HTTP (tasks 67.8, 295; UC-80 … UC-82; FR-71 … FR-74; 182/50, 182/51). What only this suite can prove:
 * that the three families' sets are read with their windows, their drafts and the revision each may go back to; that a
 * draft is shared, saved against what was read and published in place; that each refusal reaches the operator as its
 * own problem with nothing written; that every action is its own row on A-08's log; that the vocabulary names every key
 * the seeded sets carry; and that an operator whose roles hold no rules permission is refused all of it.
 *
 * **Everything published is reverted through the route under test**, and what is left behind is checked last.
 */
const RUN = `${process.pid}-${Date.now()}`;

interface Revision {
  readonly revision: number;
  readonly validFrom: string | null;
  readonly validTo: string | null;
  readonly revertsTo: number | null;
  readonly payload: Record<string, unknown>;
}
interface RulesSet {
  readonly family: string;
  readonly scope: string;
  readonly nextRevision: number;
  readonly revisions: readonly Revision[];
  readonly draft: { readonly id: string; readonly draftedAt: number; readonly draftedBy: string | null; readonly payload: unknown } | null;
}

describe('A-05, factor sets, thresholds and validation rules (tasks 67.8, 295)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let application: DataSource;
  let analyst: DataSource;
  let operator: SignedInOperator;
  let colleague: SignedInOperator;
  let author: SignedInOperator;
  let since: Date;

  const http = () => request(app.getHttpServer());
  const as = (who: SignedInOperator, call: request.Test) => call.set(who.cookie).set('origin', ADMIN_ORIGIN);
  const RULES = '/api/v1/admin/rules';
  const sets = async () =>
    ((await as(operator, http().get(RULES)).expect(200)).body as { object: { sets: RulesSet[] } }).object.sets;
  const setOf = async (family: string): Promise<RulesSet> => {
    // Moldova's factor set: another suite leaves a country of its own in force.
    const found = (await sets()).find((each) => each.family === family && each.scope === (family === 'factor_set' ? 'md' : 'vsme'));
    if (found === undefined) throw new Error(`A-05 lists no ${family} set`);
    return found;
  };
  /** What a change is made against, taken from the set as just read. */
  const readOf = (set: RulesSet) => ({ revisions: set.revisions.map((each) => each.revision), draftedAt: set.draft?.draftedAt ?? null });
  const typeOf = (response: request.Response) => (response.body as { type: string }).type;
  const detailOf = (response: request.Response) => (response.body as { detail: string }).detail;
  const actionsSince = async (accountId: string) =>
    (
      await analyst.query<{ action: string }[]>(
        `SELECT action FROM audit.system_audit_log WHERE actor_id = $1 AND action LIKE 'admin.rules.%' ORDER BY occurred_at`,
        [accountId],
      )
    ).map((row) => row.action);

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-rules-console-owner');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-rules-console-app');
    analyst = await connectAs('DB_ADMIN_RO_USER', 'DB_ADMIN_RO_PASSWORD', 'easyesg-rules-console-analyst');
    since = await databaseNow(owner);
    const server = app.getHttpServer();
    operator = await signInOperator({ server, application, email: `rules-pa-${RUN}@easyesg.md`, role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR, consoleRoles: [CONSOLE_ROLE.OPERATIONS] });
    colleague = await signInOperator({ server, application, email: `rules-colleague-${RUN}@easyesg.md`, role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR, consoleRoles: [CONSOLE_ROLE.OPERATIONS] });
    author = await signInOperator({ server, application, email: `rules-author-${RUN}@easyesg.md`, role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR, consoleRoles: [CONSOLE_ROLE.CONTENT_AUTHOR] });
  }, 180_000);

  afterAll(async () => {
    if (owner?.isInitialized) await deleteApplicabilityReplacements({ owner, since });
    await cleanupSignedInOperators({ owner });
    await app?.close();
    for (const source of [owner, application, analyst]) {
      if (source?.isInitialized) await source.destroy();
    }
  });

  it('reads the three families, each a set with its revisions in force, and refuses an operator without the permission', async () => {
    const read = await sets();
    expect([...new Set(read.map((set) => set.family))].sort()).toEqual(['applicability', 'factor_set', 'validation_rules']);
    const factors = await setOf('factor_set');
    expect(factors).toMatchObject({ scope: 'md', draft: null });
    expect(factors.revisions[0]).toMatchObject({ validFrom: null, validTo: '2027-01-01' });
    for (const set of read) expect(set.nextRevision).toBeGreaterThan(Math.max(...set.revisions.map((each) => each.revision)));

    // Each made as it is sent: a supertest call opens the server it is built on, and the first to finish closes it.
    for (const call of [
      () => http().get(RULES),
      () => http().get(`${RULES}/vocabulary`),
      () => http().put(`${RULES}/applicability/vsme/draft`).send({}),
      () => http().delete(`${RULES}/applicability/vsme/draft?draftedAt=1`),
      () => http().put(`${RULES}/applicability/vsme`).send({}),
      () => http().post(`${RULES}/applicability/vsme/reversion`).send({}),
    ]) {
      await as(author, call()).expect(403);
    }
  });

  it('names every key the sets carry, in the operator’s language, and no key as a name', async () => {
    const vocabulary = (
      (await as(operator, http().get(`${RULES}/vocabulary`)).set('accept-language', 'ro').expect(200)).body as {
        object: {
          modules: { key: string; name: string }[];
          questions: { key: string; name: string; module: string | null }[];
          memberLists: { members: { key: string; qualified: string; name: string }[] }[];
          sections: { key: string; code: string; name: string }[];
          sources: { key: string }[];
          units: { key: string }[];
          messages: { key: string; locales: string[] }[];
        };
      }
    ).object;
    const keysOf = (payload: unknown, names: readonly string[]): string[] =>
      Array.isArray(payload)
        ? payload.flatMap((each: unknown) => keysOf(each, names))
        : typeof payload === 'object' && payload !== null
          ? Object.entries(payload).flatMap(([name, value]) =>
              names.includes(name) ? [value].flat().filter((each): each is string => typeof each === 'string') : keysOf(value, names),
            )
          : [];
    const named = new Set(vocabulary.questions.map((question) => question.key));
    const rules = [(await setOf('applicability')).revisions[0].payload, (await setOf('validation_rules')).revisions[0].payload];
    const asked = keysOf(rules, ['element', 'elements', 'elementKey', 'elementKeys', 'empty']);
    expect(asked.length).toBeGreaterThan(50);
    expect(asked.filter((key) => !named.has(key))).toEqual([]);

    const members = new Set([
      ...vocabulary.sections.map((section) => section.key),
      ...vocabulary.memberLists.flatMap((list) => list.members.flatMap((member) => [member.key, member.qualified])),
    ]);
    const chosen = keysOf(rules, ['member', 'members']);
    expect(chosen.length).toBeGreaterThan(5);
    expect(chosen.filter((key) => !members.has(key))).toEqual([]);

    const messages = new Set(vocabulary.messages.map((message) => message.key));
    const shown = keysOf(rules, ['message']);
    expect(shown.length).toBeGreaterThan(20);
    expect(shown.filter((key) => !messages.has(key))).toEqual([]);

    expect(vocabulary.sections).toHaveLength(22);
    expect(vocabulary.sections.find((section) => section.code === 'M')?.name).toBe('Tranzacții imobiliare');
    expect(vocabulary.questions.find((question) => question.key === 'NumberOfEmployees')).toMatchObject({ module: 'B1' });
    // A field of the entity's record and a value a figure is worked out from sit in a module like any question.
    for (const question of vocabulary.questions.filter((each) => each.key.includes(':'))) expect(question.module).not.toBeNull();
    for (const { key, name } of [...vocabulary.questions, ...vocabulary.sections, ...vocabulary.modules]) {
      expect(name).toMatch(/\S/u);
      expect(name).not.toBe(key);
    }
  });

  it('refuses what no reader could use, a stale reading and a window the family cannot have, and writes nothing', async () => {
    const applicability = await setOf('applicability');
    const put = (body: object, path = 'applicability/vsme') => as(operator, http().put(`${RULES}/${path}`)).send(body);
    const { payload } = applicability.revisions[0];
    const read = readOf(applicability);

    const unreadable = await put({
      payload: { rules: [{ elements: ['EmployeeTurnoverRate'], condition: { kind: 'numeric_at_least', elementKey: 'NumberOfEmployees', threshold: 'fifty' } }] },
      read,
    }).expect(400);
    expect(typeOf(unreadable)).toBe(problemTypeUri(ProblemType.ValidationFailed));

    const stale = await put({ payload, read: { ...read, revisions: [applicability.nextRevision + 9] } }).expect(409);
    expect(typeOf(stale)).toBe(problemTypeUri(ProblemType.Conflict));

    for (const path of ['applicability/vsme', 'applicability/vsme/draft', 'validation_rules/vsme/draft']) {
      expect(typeOf(await put({ payload, read, validFrom: '2027-01-01' }, path).expect(400))).toBe(problemTypeUri(ProblemType.ValidationFailed));
    }
    const factors = await setOf('factor_set');
    const window = (validFrom: string | null, validTo: string | null) => ({
      payload: factors.revisions[0].payload,
      read: readOf(factors),
      validFrom,
      validTo,
    });
    await put(window('2028-01-01', '2027-06-01'), 'factor_set/md').expect(400);
    await put(window('2027-02-30', null), 'factor_set/md').expect(400);
    // Inside the seeded window, which ends of its own: refused by name, since two sets cannot be in force for one day.
    const overlaps = await put(window('2026-07-01', null), 'factor_set/md').expect(409);
    expect(detailOf(overlaps)).toContain(String(factors.revisions[0].revision));
    await put(window(null, null), 'emission/md').expect(404);

    expect(await setOf('applicability')).toEqual(applicability);
    expect(await setOf('factor_set')).toEqual(factors);
  });

  it('prepares a set in one shared draft, publishes it in place, and goes back to the revision before', async () => {
    const before = await setOf('applicability');
    const [inForce] = before.revisions;
    const { payload } = inForce;
    const path = `${RULES}/applicability/${before.scope}`;
    const draft = (who: SignedInOperator, body: object) => as(who, http().put(`${path}/draft`)).send(body);

    await draft(operator, { payload: { rules: [] }, read: readOf(before) }).expect(200);
    const drafted = await setOf('applicability');
    expect(drafted.draft).toMatchObject({ draftedBy: `rules-pa-${RUN}@easyesg.md`, payload: { rules: [] } });
    expect(drafted.revisions).toEqual(before.revisions);
    expect(drafted.nextRevision).toBe(before.nextRevision);

    // A colleague continues it; the first operator's next save, made against what they read, is refused.
    await draft(colleague, { payload, read: readOf(drafted) }).expect(200);
    const continued = await setOf('applicability');
    expect(continued.draft).toMatchObject({ draftedBy: `rules-colleague-${RUN}@easyesg.md` });
    await draft(operator, { payload: { rules: [] }, read: readOf(drafted) }).expect(409);
    await as(operator, http().put(path)).send({ payload, read: readOf(drafted) }).expect(409);
    await as(operator, http().delete(`${path}/draft?draftedAt=${drafted.draft?.draftedAt}`)).expect(409);

    let published: number | null = null;
    try {
      const response = await as(operator, http().put(path)).send({ payload, read: readOf(continued) }).expect(200);
      expect((response.body as { object: unknown }).object).toEqual({ id: continued.draft?.id, revision: before.nextRevision });
      published = before.nextRevision;
      const after = await setOf('applicability');
      expect(after.draft).toBeNull();
      expect(after.revisions).toEqual([expect.objectContaining({ revision: published, revertsTo: inForce.revision })]);
    } finally {
      if (published !== null) {
        const reverted = await as(operator, http().post(`${path}/reversion`)).send({ revision: published }).expect(200);
        expect((reverted.body as { object: { revision: number } }).object.revision).toBe(inForce.revision);
      }
    }
    // The revision left is no longer in force, so going back from it again is refused as a stale reading.
    await as(operator, http().post(`${path}/reversion`)).send({ revision: published }).expect(409);
    expect((await setOf('applicability')).revisions.map((each) => each.revision)).toEqual([inForce.revision]);

    expect(await actionsSince(operator.accountId)).toEqual(['admin.rules.draft_saved', 'admin.rules.published', 'admin.rules.reverted']);
    expect(await actionsSince(colleague.accountId)).toEqual(['admin.rules.draft_saved']);
  });

  it('gives a draft up, which leaves what is in force as it was', async () => {
    const before = await setOf('validation_rules');
    const path = `${RULES}/validation_rules/${before.scope}`;
    await as(colleague, http().put(`${path}/draft`)).send({ payload: { rules: [] }, read: readOf(before) }).expect(200);
    const { draft } = await setOf('validation_rules');
    const given = await as(colleague, http().delete(`${path}/draft?draftedAt=${draft?.draftedAt}`)).expect(200);
    expect((given.body as { object: { id: string } }).object.id).toBe(draft?.id);

    expect(await setOf('validation_rules')).toEqual(before);
    expect((await actionsSince(colleague.accountId)).at(-1)).toBe('admin.rules.draft_discarded');
  });
});
