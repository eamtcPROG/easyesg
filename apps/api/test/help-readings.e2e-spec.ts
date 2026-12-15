import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { ProblemType, problemTypeUri } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import { calendarDaysBefore } from '../src/contracts/types/time';
import { HelpReadings } from '../src/modules/platform/content/services/help-readings.service';
import { connectAs } from './support/database';

/**
 * S-33's readings and S-32's *Asked most this month* over real HTTP (task 230; `architecture.md` §12.5.6's task-230 row):
 * a reading of an article in force counted on its day, one not in force refused and counted nowhere, and the ranking —
 * an article read past the one read most moves to the top, ties keep the library's order, and the thirtieth day back
 * counts while the thirty-first does not.
 *
 * **What it needs and does not create**: the starter help library, which `pretest:e2e`'s `config:seed` publishes. **What
 * it leaves**: the readings it posts, which the table keeps with no limit and the application cannot delete — harmless,
 * since every case reads the counts as it finds them and computes what it needs on top. The two edge days it writes as
 * the owner it takes away again by the same amount.
 */
describe('help readings and what is asked most (task 230)', () => {
  let app: NestExpressApplication;
  let application: DataSource;
  let owner: DataSource;

  const http = () => request(app.getHttpServer());
  const objects = <T>(response: request.Response) => (response.body as { objects: T[] }).objects;

  const library = async () =>
    objects<{ key: string }>(await http().get('/api/v1/content/help/articles?locale=ro').expect(200)).map(
      (article) => article.key,
    );
  const mostRead = async (locale = 'ro') =>
    objects<{ key: string; locale: string; module: string; readingMinutes: number }>(
      await http().get(`/api/v1/content/help/most-read?locale=${locale}`).expect(200),
    );

  /** Each article's readings over the window, as the database sums them. */
  const counts = async (): Promise<Map<string, number>> => {
    const from = calendarDaysBefore({ date: app.get(HelpReadings).today(), days: 29 });
    const rows = await application.query<{ article_key: string; readings: string }[]>(
      `SELECT article_key, sum(readings)::text AS readings FROM config.help_reading WHERE day >= $1::date GROUP BY article_key`,
      [from],
    );
    return new Map(rows.map((row) => [row.article_key, Number(row.readings)]));
  };

  const read = async (key: string, times: number) => {
    for (let reading = 0; reading < times; reading += 1) {
      await http().post(`/api/v1/content/help/articles/${key}/readings`).expect(204);
    }
    await app.get(HelpReadings).write();
  };

  /** Adds readings on a day as the owner, and answers how to take them away again. */
  const boost = async (input: { key: string; day: string; readings: number }) => {
    await owner.query(
      `INSERT INTO config.help_reading AS r (article_key, day, readings) VALUES ($1, $2::date, $3)
       ON CONFLICT (article_key, day) DO UPDATE SET readings = r.readings + excluded.readings`,
      [input.key, input.day, input.readings],
    );
    // Taken away in the order the table's check allows: the row goes where the boost was all it held, else shrinks.
    return async () => {
      const params = [input.key, input.day, input.readings];
      await owner.query(`DELETE FROM config.help_reading WHERE article_key = $1 AND day = $2::date AND readings = $3`, params);
      await owner.query(
        `UPDATE config.help_reading SET readings = readings - $3 WHERE article_key = $1 AND day = $2::date AND readings > $3`,
        params,
      );
    };
  };

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-help-readings-app');
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-help-readings-owner');
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await application?.destroy();
    await owner?.destroy();
  });

  it('counts a reading of an article in force on today’s row, naming nobody, and refuses one not in force', async () => {
    const [first] = await library();
    const today = app.get(HelpReadings).today();
    const rowOf = async (key: string) =>
      application.query<{ readings: string }[]>(
        `SELECT readings::text AS readings FROM config.help_reading WHERE article_key = $1 AND day = $2::date`,
        [key, today],
      );
    const before = Number((await rowOf(first))[0]?.readings ?? 0);

    await read(first, 2);
    const refused = await http().post('/api/v1/content/help/articles/e2e-not-in-force/readings').expect(404);
    expect((refused.body as { type: string }).type).toBe(problemTypeUri(ProblemType.NotFound));
    await app.get(HelpReadings).write();

    expect(Number((await rowOf(first))[0].readings)).toBe(before + 2);
    expect(await rowOf('e2e-not-in-force')).toEqual([]);
    // The row is an article, a day and a count — nothing that could name a reader.
    const columns = await application.query<{ column_name: string }[]>(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'config' AND table_name = 'help_reading'
        ORDER BY ordinal_position`,
    );
    expect(columns.map((column) => column.column_name)).toEqual(['article_key', 'day', 'readings']);
  });

  it('moves an article read past the one read most to the top, and lists at most five, each as the library serves it', async () => {
    const keys = await library();
    const counted = await counts();
    const top = Math.max(0, ...keys.map((key) => counted.get(key) ?? 0));
    // The article read least — the last in the library among equals — so it starts as far down as it can.
    const target = [...keys].reverse().reduce((least, key) =>
      (counted.get(key) ?? 0) < (counted.get(least) ?? 0) ? key : least,
    );
    await read(target, top - (counted.get(target) ?? 0) + 1);

    const ranked = await mostRead('en');
    expect(ranked[0]).toMatchObject({ key: target, locale: 'en' });
    expect(ranked.length).toBeLessThanOrEqual(5);
    expect(ranked.every((article) => keys.includes(article.key) && article.readingMinutes >= 1)).toBe(true);
    const after = await counts();
    const readings = ranked.map((article) => after.get(article.key) ?? 0);
    expect(readings).toEqual([...readings].sort((a, b) => b - a));
  });

  it('breaks a tie by the library’s order', async () => {
    const keys = await library();
    const counted = await counts();
    const [earlier, later] = [keys[0], keys[1]];
    // Lift both to one count above everything else, the later one first, so the order of reading cannot decide it.
    const top = Math.max(0, ...keys.map((key) => counted.get(key) ?? 0)) + 1;
    await read(later, top - (counted.get(later) ?? 0));
    await read(earlier, top - (counted.get(earlier) ?? 0));

    expect((await mostRead()).slice(0, 2).map((article) => article.key)).toEqual([earlier, later]);
  });

  it('counts the thirtieth day back and not the thirty-first', async () => {
    const keys = await library();
    const today = app.get(HelpReadings).today();
    const counted = await counts();
    const top = Math.max(0, ...keys.map((key) => counted.get(key) ?? 0));
    const target = keys[keys.length - 1];
    const lift = top - (counted.get(target) ?? 0) + 1000;

    const outside = await boost({ key: target, day: calendarDaysBefore({ date: today, days: 30 }), readings: lift });
    try {
      expect((await mostRead())[0]?.key).not.toBe(target);
    } finally {
      await outside();
    }

    const inside = await boost({ key: target, day: calendarDaysBefore({ date: today, days: 29 }), readings: lift });
    try {
      expect((await mostRead())[0]?.key).toBe(target);
    } finally {
      await inside();
    }
  });

  it('refuses a language the platform does not publish in', async () => {
    await http().get('/api/v1/content/help/most-read?locale=de').expect(400);
  });
});
