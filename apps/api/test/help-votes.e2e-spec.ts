import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { initialiseCatalogue } from '../src/app/messages/catalogue';
import { ProblemType, problemTypeUri } from '../src/app/filters/problem-types';
import { configureHttpApp } from '../src/main.http';
import { calendarDateIn } from '../src/contracts/types/time';
import { HELP_VOTE_TIMEZONE } from '../src/modules/platform/content/constants/help-vote.constants';
import { voteMonth } from '../src/modules/platform/content/domain/help-vote';
import { connectAs } from './support/database';

/**
 * S-33's *Did this answer your question?* over real HTTP (task 231; `architecture.md` §12.5.6's task-231 row): each press
 * one vote on the article's row for this month, answered with the month's counts — nothing beneath the twentieth vote,
 * both from it — an article not in force refused and counted nowhere, an answer that is neither refused.
 *
 * **What it needs and does not create**: the starter help library, which `pretest:e2e`'s `config:seed` publishes. **What
 * it leaves**: nothing — the one article's row for this month is taken aside as the owner before the cases and put back
 * as it was after them, so a month the browser suite or an earlier run voted in reads the same afterwards.
 */
describe('help votes (task 231)', () => {
  let app: NestExpressApplication;
  let application: DataSource;
  let owner: DataSource;
  let key: string;
  let month: string;
  let kept: { yes: string; no: string } | undefined;

  const http = () => request(app.getHttpServer());
  const value = <T>(response: request.Response) => (response.body as { object: T }).object;
  const vote = async (answer: string) =>
    value<{ yes: number | null; votes: number | null }>(
      await http().post(`/api/v1/content/help/articles/${key}/votes`).send({ answer }).expect(200),
    );
  const rowOf = (article: string) =>
    application.query<{ yes: string; no: string }[]>(
      `SELECT yes::text, no::text FROM config.help_vote WHERE article_key = $1 AND month = $2::date`,
      [article, month],
    );

  beforeAll(async () => {
    await initialiseCatalogue();
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
    configureHttpApp(app);
    await app.init();
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-help-votes-app');
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-help-votes-owner');

    const library = await http().get('/api/v1/content/help/articles?locale=ro').expect(200);
    key = (library.body as { objects: { key: string }[] }).objects[0].key;
    month = voteMonth({ today: calendarDateIn({ instant: new Date(), timezone: HELP_VOTE_TIMEZONE }) });
    [kept] = await rowOf(key);
    await owner.query(`DELETE FROM config.help_vote WHERE article_key = $1 AND month = $2::date`, [key, month]);
  }, 60_000);

  afterAll(async () => {
    await owner?.query(`DELETE FROM config.help_vote WHERE article_key = $1 AND month = $2::date`, [key, month]);
    if (kept !== undefined) {
      await owner?.query(`INSERT INTO config.help_vote (article_key, month, yes, no) VALUES ($1, $2::date, $3, $4)`, [
        key,
        month,
        kept.yes,
        kept.no,
      ]);
    }
    await app?.close();
    await application?.destroy();
    await owner?.destroy();
  });

  it('counts each press on this month’s row and shows nothing until the twentieth vote, then both counts', async () => {
    for (let press = 0; press < 19; press += 1) {
      await expect(vote(press < 10 ? 'yes' : 'no')).resolves.toEqual({ yes: null, votes: null });
    }
    const hidden = await http().get(`/api/v1/content/help/articles/${key}/votes`).expect(200);
    expect(value(hidden)).toEqual({ yes: null, votes: null });

    await expect(vote('yes')).resolves.toEqual({ yes: 11, votes: 20 });
    const shown = await http().get(`/api/v1/content/help/articles/${key}/votes`).expect(200);
    expect(value(shown)).toEqual({ yes: 11, votes: 20 });

    expect(await rowOf(key)).toEqual([{ yes: '11', no: '9' }]);
    // The row is an article, a month and two counts — nothing that could name a reader.
    const columns = await application.query<{ column_name: string }[]>(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'config' AND table_name = 'help_vote'
        ORDER BY ordinal_position`,
    );
    expect(columns.map((column) => column.column_name)).toEqual(['article_key', 'month', 'yes', 'no']);
  });

  it('refuses a vote or a read for an article not in force, and counts nothing', async () => {
    const refused = await http()
      .post('/api/v1/content/help/articles/e2e-not-in-force/votes')
      .send({ answer: 'yes' })
      .expect(404);
    expect((refused.body as { type: string }).type).toBe(problemTypeUri(ProblemType.NotFound));
    await http().get('/api/v1/content/help/articles/e2e-not-in-force/votes').expect(404);
    expect(await rowOf('e2e-not-in-force')).toEqual([]);
  });

  it('refuses an answer that is neither yes nor no, and counts nothing', async () => {
    const before = await rowOf(key);
    await http().post(`/api/v1/content/help/articles/${key}/votes`).send({ answer: 'maybe' }).expect(400);
    await http().post(`/api/v1/content/help/articles/${key}/votes`).send({}).expect(400);
    expect(await rowOf(key)).toEqual(before);
  });
});
