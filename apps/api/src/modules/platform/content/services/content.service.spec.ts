import { Logger } from '@nestjs/common';
import { LABEL_STANDING, type FallbackReport } from '@easyesg/i18n';
import { type SeedEntry, seedConfigurationStore } from '@api/testing/seed-configuration-store';
import { CONTENT_KIND } from '../constants/content.constants';
import { HelpArticleNotFoundError } from '../errors/content.errors';
import type { CountedReading } from '../domain/most-read';
import type { GatheredReading } from '../domain/reading-gathering';
import { ContentService } from './content.service';
import { HelpReadings } from './help-readings.service';
import { HelpVotes } from './help-votes.service';
import { HELP_VOTE_ANSWER } from '../constants/help-vote.constants';
import { PublishedContentReader } from './published-content-reader.service';

const section = (heading: string) => ({ heading, body: `${heading}.`, disclosed: false });
const article = (title: string) => ({ title, summary: `${title}, pe scurt.`, module: 'B1', sections: [section('A')] });

const entry = (kind: string, scope: string, payload: Record<string, unknown>, revision = 1): SeedEntry => ({
  kind,
  scope,
  revision,
  payload,
});

const ENTRIES: SeedEntry[] = [
  entry(CONTENT_KIND.HELP_TOPIC, 'first-report', {
    order: 1,
    locales: { ro: { title: 'Primul raport', summary: 'Început.' }, en: { title: 'First report', summary: 'Start.' } },
  }),
  entry(CONTENT_KIND.HELP_ARTICLE, 'locking', {
    topic: 'first-report',
    order: 2,
    related: ['gone', 'what-vsme-asks'],
    locales: { ro: article('Blocarea'), en: article('Locking') },
  }),
  entry(CONTENT_KIND.HELP_ARTICLE, 'what-vsme-asks', {
    topic: 'first-report',
    order: 1,
    locales: { ro: article('Ce cere VSME') },
  }),
  entry(CONTENT_KIND.PLAN_COPY, 'standard', {
    order: 1,
    locales: { ro: { name: 'Standard', summary: 'Mai mulți colegi.', highlights: ['Cinci entități'] } },
  }),
];

/** 1 Dec 2026, 23:30 in Chișinău — still the 1st there, the 1st in UTC too. */
const NOW = new Date('2026-12-01T21:30:00Z');

const serviceOver = (entries: readonly SeedEntry[], counted: readonly CountedReading[] = []) => {
  const reported: FallbackReport[] = [];
  const asked: unknown[] = [];
  const recorded: GatheredReading[] = [];
  const since: string[] = [];
  const readings = new HelpReadings(
    {
      record: ({ gathered }) => {
        recorded.push(...gathered);
        return Promise.resolve();
      },
      countedSince: ({ from }) => {
        since.push(from);
        return Promise.resolve([...counted]);
      },
    },
    () => NOW,
  );
  const voted: { key: string; month: string; answer: string }[] = [];
  const votes = new HelpVotes(
    {
      record: (vote) => {
        voted.push({ ...vote });
        return Promise.resolve({ yes: voted.filter((v) => v.answer === HELP_VOTE_ANSWER.YES).length, no: 19 });
      },
      countFor: () => Promise.resolve({ yes: 0, no: 3 }),
      countsFor: ({ keys }) => Promise.resolve(new Map(keys.filter((key) => key === 'locking').map((key) => [key, { yes: 17, no: 4 }]))),
    },
    () => NOW,
  );
  const service = new ContentService(
    new PublishedContentReader(seedConfigurationStore(entries)),
    { report: (report) => reported.push(report) },
    {
      label: (query) => {
        asked.push(query);
        return query.key === 'EnergyConsumptionFromFuels'
          ? { text: `${query.key} in ${query.locale}`, standing: LABEL_STANDING.OFFICIAL }
          : null;
      },
    },
    readings,
    votes,
  );
  return { service, reported, asked, readings, recorded, since, voted };
};

describe('ContentService (FR-61, FR-64; task 76)', () => {
  it('lists the library in order, each article in the locale asked for or in Romanian', async () => {
    const { service } = serviceOver(ENTRIES);
    const listed = await service.helpArticles({ locale: 'en' });
    expect(listed.map(({ article }) => [article.key, article.served.locale])).toEqual([
      ['what-vsme-asks', 'ro'],
      ['locking', 'en'],
    ]);
  });

  it('lists each article beside its votes this month, nothing shown below twenty (task 236)', async () => {
    const { service } = serviceOver(ENTRIES);
    const listed = await service.helpArticles({ locale: 'en' });
    expect(listed.map(({ article, votes }) => [article.key, votes])).toEqual([
      ['what-vsme-asks', { yes: null, votes: null }],
      ['locking', { yes: 17, votes: 21 }],
    ]);
  });

  it('reports each item a reader was shown in Romanian, under its content key and the locale asked for', async () => {
    const { service, reported } = serviceOver(ENTRIES);
    await service.helpArticles({ locale: 'en' });
    service.planCopy({ locale: 'ru' });
    service.helpTopics({ locale: 'en' });
    expect(reported).toEqual([
      { key: 'help_article/what-vsme-asks', locale: 'en' },
      { key: 'plan_copy/standard', locale: 'ru' },
    ]);
  });

  it('reports nothing for Romanian, which every item carries', async () => {
    const { service, reported } = serviceOver(ENTRIES);
    await service.helpArticles({ locale: 'ro' });
    expect(reported).toEqual([]);
  });

  it('serves one article with what it names to read next that is in force, and reports what was shown', () => {
    const { service, reported } = serviceOver(ENTRIES);
    const { article: served, related } = service.helpArticle({ key: 'locking', locale: 'en' });
    expect(served.served).toMatchObject({ locale: 'en', fellBack: false });
    expect(related.map((item) => [item.key, item.served.locale])).toEqual([['what-vsme-asks', 'ro']]);
    expect(reported).toEqual([{ key: 'help_article/what-vsme-asks', locale: 'en' }]);
  });

  it('names the fields an article is about from its version’s labels, in the language its text is served in (task 229)', () => {
    const { service, asked } = serviceOver([
      ...ENTRIES,
      entry(CONTENT_KIND.HELP_ARTICLE, 'electricity', {
        topic: 'first-report',
        order: 3,
        taxonomyVersion: '2026-05-01',
        fields: ['EnergyConsumptionFromFuels', 'TotalEnergyConsumption'],
        locales: { ro: article('Electricitate') },
      }),
    ]);
    const { fields } = service.helpArticle({ key: 'electricity', locale: 'en' });
    expect(asked).toEqual([
      { version: '2026-05-01', locale: 'ro', key: 'EnergyConsumptionFromFuels' },
      { version: '2026-05-01', locale: 'ro', key: 'TotalEnergyConsumption' },
    ]);
    // A label the resolver cannot give is left out, never shown as a key.
    expect(fields).toEqual([{ key: 'EnergyConsumptionFromFuels', label: 'EnergyConsumptionFromFuels in ro' }]);
  });

  it('names no field for an article that names no version', () => {
    const { service, asked } = serviceOver(ENTRIES);
    expect(service.helpArticle({ key: 'locking', locale: 'en' }).fields).toEqual([]);
    expect(asked).toEqual([]);
  });

  it('answers not found for a key with no article in force — a draft has no address', () => {
    const { service, reported } = serviceOver(ENTRIES);
    expect(() => service.helpArticle({ key: 'draft-only', locale: 'ro' })).toThrow(HelpArticleNotFoundError);
    expect(reported).toEqual([]);
  });

  it('leaves out an item the store holds unreadable rather than half-showing it', () => {
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { service } = serviceOver([...ENTRIES, entry(CONTENT_KIND.HELP_TOPIC, 'broken', { order: 2, locales: {} })]);
    expect(service.helpTopics({ locale: 'ro' }).map((item) => item.key)).toEqual(['first-report']);
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('help_topic/broken (revision 1) is not readable'));
    logged.mockRestore();
  });

  it('counts a reading of an article in force under its day in Chișinău, written on the next write (task 230)', async () => {
    const { service, readings, recorded } = serviceOver(ENTRIES);
    service.countReading({ key: 'locking' });
    service.countReading({ key: 'locking' });
    expect(recorded).toEqual([]);
    await readings.write();
    expect(recorded).toEqual([{ key: 'locking', day: '2026-12-01', readings: 2 }]);
  });

  it('refuses a reading of a key with no article in force, and counts nothing', async () => {
    const { service, readings, recorded } = serviceOver(ENTRIES);
    expect(() => service.countReading({ key: 'draft-only' })).toThrow(HelpArticleNotFoundError);
    await readings.write();
    expect(recorded).toEqual([]);
  });

  it('counts a vote on an article in force in its month in Chișinău, answering the month’s counts after it (task 231)', async () => {
    const { service, voted } = serviceOver(ENTRIES);
    await expect(service.vote({ key: 'locking', answer: HELP_VOTE_ANSWER.YES })).resolves.toEqual({ yes: 1, votes: 20 });
    expect(voted).toEqual([{ key: 'locking', month: '2026-12-01', answer: 'yes' }]);
  });

  it('refuses a vote or a count for a key with no article in force, and counts nothing', async () => {
    const { service, voted } = serviceOver(ENTRIES);
    expect(() => service.vote({ key: 'draft-only', answer: HELP_VOTE_ANSWER.NO })).toThrow(HelpArticleNotFoundError);
    expect(() => service.articleVotes({ key: 'draft-only' })).toThrow(HelpArticleNotFoundError);
    expect(voted).toEqual([]);
    await expect(service.articleVotes({ key: 'locking' })).resolves.toEqual({ yes: null, votes: null });
  });

  it('serves the articles read most over thirty days in the language asked for, and reports what fell back', async () => {
    const { service, since, reported } = serviceOver(ENTRIES, [
      { key: 'what-vsme-asks', readings: 7 },
      { key: 'locking', readings: 3 },
      { key: 'withdrawn', readings: 40 },
    ]);
    const shown = await service.mostRead({ locale: 'en' });
    expect(since).toEqual(['2026-11-02']);
    expect(shown.map(({ article }) => [article.key, article.served.locale])).toEqual([
      ['what-vsme-asks', 'ro'],
      ['locking', 'en'],
    ]);
    expect(reported).toEqual([{ key: 'help_article/what-vsme-asks', locale: 'en' }]);
  });
});
