import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { ProblemType, problemTypeUri } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import { HelpSearchStoreRepository } from '../src/infrastructure/persistence/platform/help-search-store.repository';
import { ADMIN_ROLE } from '../src/modules/platform/admin/models/admin-session.model';
import { CONSOLE_ROLE } from '../src/modules/platform/admin/models/console-role.model';
import { HELP_SEARCH_KEPT_MONTHS } from '../src/modules/platform/content/constants/help-search.constants';
import { searchFolded } from '@easyesg/i18n';
import { connectAs } from './support/database';
import { ADMIN_ORIGIN, cleanupSignedInOperators, signInOperator, type SignedInOperator } from './support/signed-in-operator';

const RUN = `${process.pid}${Date.now()}`;
/** The language the cases search in — its chips are taken aside before them and put back after. */
const LOCALE = 'ru';
/** Words no other run or suite searches, so the window's counts are this run's alone. */
const WORDS = { often: `частый поиск ${RUN}`, once: `редкий поиск ${RUN}`, missing: `нет ответа ${RUN}` };
/** Words as they are recorded — folded, so Russian's *й* reads *и*, as S-32's own matching reads it. */
const folded = (text: string) => searchFolded({ text, locale: LOCALE });

interface Console {
  locale: string;
  from: string;
  to: string;
  frequent: { words: string; searches: number; latestMatched: number; lastSearchedAt: number }[];
  unanswered: { words: string; times: number; reports: number; lastSearchedAt: number }[];
  chips: { id: string; locale: string; words: string; label: string; chosenAt: number }[];
}

/**
 * S-32's searches and A-23 over real HTTP (task 232; `architecture.md` §12.5.6's task-232 row): a search recorded under its
 * folded words with no reader named, a reader's report among the unanswered, the frequent and the unanswered read on A-23
 * by a content author, a chip chosen and removed by a publisher alone — each on the system audit log — refused for words
 * nobody searched, a sixth or a repeat, and **the purge deleting, as the worker's role, what the request tier cannot**.
 *
 * **What it needs and does not create**: nothing seeded — the searches are its own. **What it leaves**: nothing — its
 * searches carry this run's mark and are deleted as the owner after the cases, and the Russian chips another run or the
 * browser suite chose are taken aside before them and put back as they were.
 */
describe('help searches (task 232)', () => {
  let app: NestExpressApplication;
  let owner: DataSource;
  let application: DataSource;
  let worker: DataSource;
  let analyst: DataSource;
  let author: SignedInOperator;
  let publisher: SignedInOperator;
  let kept: { id: string; locale: string; words: string; label: string; chosen_at: Date }[] = [];

  const http = () => request(app.getHttpServer());
  const as = (who: SignedInOperator, call: request.Test) => call.set(who.cookie).set('origin', ADMIN_ORIGIN);
  const search = (words: string, matched: number) =>
    http().post('/api/v1/content/help/searches').send({ words, locale: LOCALE, matched }).expect(204);
  const read = async (): Promise<Console> =>
    ((await as(author, http().get('/api/v1/admin/help-searches').query({ locale: LOCALE })).expect(200)).body as { object: Console })
      .object;
  const choose = (body: Record<string, string>) =>
    as(publisher, http().post('/api/v1/admin/help-searches/chips')).send({ locale: LOCALE, ...body });
  const chosen = async () =>
    ((await http().get('/api/v1/content/help/searches/chosen').query({ locale: LOCALE }).expect(200)).body as {
      objects: { label: string }[];
    }).objects.map((chip) => chip.label);
  const loggedFor = (action: string, targetId: string) =>
    analyst.query<{ actor_id: string }[]>(
      `SELECT actor_id FROM audit.system_audit_log WHERE action = $1 AND target_id = $2`,
      [action, targetId],
    );

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-help-searches-owner');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-help-searches-app');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-help-searches-worker');
    analyst = await connectAs('DB_ADMIN_RO_USER', 'DB_ADMIN_RO_PASSWORD', 'easyesg-help-searches-analyst');
    const server = app.getHttpServer();
    author = await signInOperator({
      server,
      application,
      email: `help-searches-author-${RUN}@easyesg.md`,
      role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
      consoleRoles: [CONSOLE_ROLE.CONTENT_AUTHOR],
    });
    publisher = await signInOperator({
      server,
      application,
      email: `help-searches-publisher-${RUN}@easyesg.md`,
      role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
      consoleRoles: [CONSOLE_ROLE.CONTENT_PUBLISHER],
    });
    // In a CTE, so the answer is rows whatever TypeORM makes of a bare `DELETE`'s result.
    kept = await owner.query(
      `WITH taken AS (DELETE FROM config.help_search_chip WHERE locale = $1 RETURNING *) SELECT * FROM taken`,
      [LOCALE],
    );
  }, 120_000);

  afterAll(async () => {
    await owner?.query(`DELETE FROM config.help_search WHERE words LIKE $1`, [`%${RUN}`]);
    await owner?.query(`DELETE FROM config.help_search_chip WHERE locale = $1`, [LOCALE]);
    for (const chip of kept) {
      await owner.query(
        `INSERT INTO config.help_search_chip (id, locale, words, label, chosen_at) VALUES ($1, $2, $3, $4, $5)`,
        [chip.id, chip.locale, chip.words, chip.label, chip.chosen_at],
      );
    }
    if (owner !== undefined) await cleanupSignedInOperators({ owner });
    await app?.close();
    for (const source of [owner, application, worker, analyst]) if (source?.isInitialized) await source.destroy();
  });

  it('records a search under its folded words, with its count and its language, and nothing naming a reader', async () => {
    await search(`  ЧАСТЫЙ   поиск ${RUN} `, 3);

    const rows = await application.query<{ kind: string; words: string; locale: string; matched: number }[]>(
      `SELECT kind, words, locale, matched FROM config.help_search WHERE words = $1`,
      [folded(WORDS.often)],
    );
    expect(rows).toEqual([{ kind: 'search', words: folded(WORDS.often), locale: LOCALE, matched: 3 }]);
    const columns = await application.query<{ column_name: string }[]>(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'config' AND table_name = 'help_search'
        ORDER BY ordinal_position`,
    );
    expect(columns.map((column) => column.column_name)).toEqual(['id', 'kind', 'words', 'locale', 'matched', 'searched_at']);
  });

  it('refuses blank words, a language not published in and a count that is not a whole number, recording nothing', async () => {
    const count = async () =>
      (await application.query<{ n: number }[]>(`SELECT count(*)::int AS n FROM config.help_search WHERE words LIKE $1`, [`%${RUN}`]))[0].n;
    const before = await count();
    const refused = await http().post('/api/v1/content/help/searches').send({ words: '́ ', locale: LOCALE, matched: 0 }).expect(400);
    expect((refused.body as { type: string }).type).toBe(problemTypeUri(ProblemType.ValidationFailed));
    await http().post('/api/v1/content/help/searches').send({ words: `x ${RUN}`, locale: 'de', matched: 0 }).expect(400);
    await http().post('/api/v1/content/help/searches').send({ words: `x ${RUN}`, locale: LOCALE, matched: 1.5 }).expect(400);
    await http().post('/api/v1/content/help/searches').send({ words: 'x'.repeat(201), locale: LOCALE, matched: 0 }).expect(400);
    await expect(count()).resolves.toBe(before);
  });

  it('lists on A-23 the frequent searches, most first, and the unanswered with the readers’ reports among them', async () => {
    await search(WORDS.often, 2);
    await search(WORDS.once, 1);
    await search(WORDS.missing, 0);
    await http().post('/api/v1/content/help/unanswered').send({ words: `НЕТ ответа ${RUN}`, locale: LOCALE }).expect(204);

    const read1 = await read();
    expect(read1.locale).toBe(LOCALE);
    const mine = read1.frequent.filter((row) => row.words.endsWith(RUN));
    expect(mine.map(({ words, searches, latestMatched }) => ({ words, searches, latestMatched }))).toEqual([
      { words: folded(WORDS.often), searches: 2, latestMatched: 2 },
      // Ties go to the latest search.
      { words: folded(WORDS.missing), searches: 1, latestMatched: 0 },
      { words: folded(WORDS.once), searches: 1, latestMatched: 1 },
    ]);
    expect(read1.unanswered.filter((row) => row.words.endsWith(RUN)).map(({ words, times, reports }) => ({ words, times, reports }))).toEqual([
      { words: folded(WORDS.missing), times: 2, reports: 1 },
    ]);
  });

  it('chooses a chip as a publisher writes it, shows it to readers at once and logs it; refuses an author', async () => {
    await as(author, http().post('/api/v1/admin/help-searches/chips'))
      .send({ locale: LOCALE, words: WORDS.often, label: 'Частый поиск' })
      .expect(403);

    const response = await choose({ words: WORDS.often, label: `  Частый   поиск ` }).expect(201);
    const chip = (response.body as { object: Console['chips'][number] }).object;
    expect(chip).toMatchObject({ locale: LOCALE, words: folded(WORDS.often), label: 'Частый поиск' });
    await expect(chosen()).resolves.toEqual(['Частый поиск']);
    expect((await read()).chips.map((row) => row.id)).toEqual([chip.id]);
    await expect(loggedFor('admin.help_search.chip_chosen', chip.id)).resolves.toEqual([{ actor_id: publisher.accountId }]);
  });

  it('refuses words nobody searched in the window, words chosen already, and a sixth chip', async () => {
    const unlisted = await choose({ words: `никто не искал ${RUN}`, label: 'Никто' }).expect(409);
    expect((unlisted.body as { type: string }).type).toBe(problemTypeUri(ProblemType.Conflict));
    await choose({ words: WORDS.often.toUpperCase(), label: 'Ещё раз' }).expect(409);

    for (const words of [WORDS.once, WORDS.missing]) await choose({ words, label: words }).expect(201);
    const fillers = [`первый ${RUN}`, `второй ${RUN}`, `третий ${RUN}`];
    for (const words of fillers) await search(words, 1);
    await choose({ words: fillers[0], label: 'Первый' }).expect(201);
    await choose({ words: fillers[1], label: 'Второй' }).expect(201);
    await choose({ words: fillers[2], label: 'Третий' }).expect(409);
    await expect(chosen()).resolves.toHaveLength(5);
  });

  it('removes a chip at once and logs it; a second removal finds nothing', async () => {
    const [first] = (await read()).chips;
    await as(publisher, http().delete(`/api/v1/admin/help-searches/chips/${first.id}`)).expect(204);
    await expect(chosen()).resolves.not.toContain(first.label);
    await expect(loggedFor('admin.help_search.chip_removed', first.id)).resolves.toEqual([{ actor_id: publisher.accountId }]);

    const again = await as(publisher, http().delete(`/api/v1/admin/help-searches/chips/${first.id}`)).expect(404);
    expect((again.body as { type: string }).type).toBe(problemTypeUri(ProblemType.NotFound));
  });

  it('purges, as the worker, the searches older than twelve months — which the request tier cannot', async () => {
    const asOf = new Date('2026-10-24T01:00:00Z');
    const [old, recent] = await owner.query<{ id: string }[]>(
      `INSERT INTO config.help_search (kind, words, locale, matched, searched_at)
       VALUES ('search', $3, 'ru', 0, $1::timestamptz - make_interval(months => $2::int, days => 1)),
              ('search', $4, 'ru', 0, $1::timestamptz - make_interval(months => $2::int) + interval '1 day')
       RETURNING id`,
      [asOf, HELP_SEARCH_KEPT_MONTHS, `старый ${RUN}`, `недавний ${RUN}`],
    );

    await expect(application.query(`DELETE FROM config.help_search WHERE id = $1`, [old.id])).rejects.toThrow(/permission denied/);

    const purged = await new HelpSearchStoreRepository(worker).purgeOlderThan({ asOf, months: HELP_SEARCH_KEPT_MONTHS });
    expect(purged).toBeGreaterThanOrEqual(1);
    const left = await owner.query<{ id: string }[]>(`SELECT id FROM config.help_search WHERE id = ANY($1)`, [[old.id, recent.id]]);
    expect(left).toEqual([{ id: recent.id }]);
  });
});
