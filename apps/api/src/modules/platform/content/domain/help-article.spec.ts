import { helpArticleRefusal, readHelpArticle } from './help-article';

const text = (title: string) => ({
  title,
  summary: 'Ce întreabă fiecare secțiune.',
  module: 'B1 · Baza de întocmire',
  sections: [
    { heading: 'Pe scurt', body: 'Unsprezece secțiuni.', disclosed: false },
    { heading: 'Exemplu', body: '- o brutărie\n- un atelier', disclosed: true },
  ],
});

const ARTICLE = {
  topic: 'first-report',
  order: 2,
  related: ['locking-a-period'],
  locales: { ro: text('Ce cere VSME'), en: { ...text('What VSME asks'), module: 'B1 · Basis for preparation' } },
};

describe('readHelpArticle', () => {
  it('reads an article whole: its topic, its place, what to read next and each locale’s sections', () => {
    const read = (block: ReturnType<typeof text>) => ({
      ...block,
      sections: block.sections.map((section) => ({ ...section, summary: null })),
    });
    expect(readHelpArticle(ARTICLE)).toEqual({
      topic: 'first-report',
      order: 2,
      related: ['locking-a-period'],
      modules: [],
      taxonomyVersion: null,
      fields: [],
      text: {
        source: read(ARTICLE.locales.ro),
        byLocale: { ro: read(ARTICLE.locales.ro), en: read(ARTICLE.locales.en) },
      },
    });
  });

  it('reads the modules, the taxonomy version and its fields, and a disclosed section’s summary (task 229)', () => {
    const disclosed = { heading: 'De unde vine', body: 'Din standard.', disclosed: true, summary: 'Standardul VSME, B3' };
    const article = readHelpArticle({
      ...ARTICLE,
      modules: ['B3', 'C3'],
      taxonomyVersion: '2026-05-01',
      fields: ['EnergyConsumptionFromFuels'],
      locales: { ro: { ...text('Energie'), sections: [...text('Energie').sections, disclosed] } },
    });
    expect(article).toMatchObject({ modules: ['B3', 'C3'], taxonomyVersion: '2026-05-01', fields: ['EnergyConsumptionFromFuels'] });
    expect(article?.text.source.sections[2]).toEqual(disclosed);
  });

  it('reads an article that names nothing to read next', () => {
    const { related: _related, ...rest } = ARTICLE;
    expect(readHelpArticle(rest)?.related).toEqual([]);
  });

  it('reads nothing of an article it refuses', () => {
    expect(readHelpArticle({ ...ARTICLE, order: -1 })).toBeNull();
  });
});

describe('helpArticleRefusal', () => {
  it('admits an article the reader reads', () => {
    expect(helpArticleRefusal(ARTICLE)).toBeNull();
  });

  it.each([
    [{ ...ARTICLE, topic: '' }, 'its topic is not a key'],
    [{ ...ARTICLE, related: ['ok', 4] }, 'its articles to read next: entry 2 is not a key'],
    [{ ...ARTICLE, locales: { en: ARTICLE.locales.en } }, 'carries no ro text'],
    [{ ...ARTICLE, locales: { ro: { ...text('Titlu'), sections: [] } } }, 'in ro: has no section'],
    [{ ...ARTICLE, locales: { ro: { ...text('Titlu'), module: ' ' } } }, 'in ro: its module is blank'],
    [
      { ...ARTICLE, locales: { ro: { ...text('Titlu'), sections: [{ heading: 'A', body: 'B' }] } } },
      'in ro: its section 1 does not say whether it is disclosed',
    ],
    [
      { ...ARTICLE, locales: { ro: { ...text('Titlu'), sections: [{ heading: 'A', body: '<p>B</p>', disclosed: false }] } } },
      'in ro: its section 1 its body carries an HTML tag',
    ],
    [{ ...ARTICLE, locales: { ro: text('Vezi FR-61') } }, 'in ro: its title carries a specification identifier'],
    [{ ...ARTICLE, modules: ['B12'] }, 'its modules: entry 1 is not one of the standard’s modules'],
    [{ ...ARTICLE, modules: ['B3', 'B3'] }, 'its modules: entry 2 repeats B3'],
    [{ ...ARTICLE, modules: 'B3' }, 'its modules: is not a list'],
    [{ ...ARTICLE, taxonomyVersion: '2031-01-01' }, 'its taxonomy version is not a version the release labels'],
    [{ ...ARTICLE, fields: ['EnergyConsumptionFromFuels'] }, 'its fields: entry 1 is not a field, since no taxonomy version is named'],
    [
      { ...ARTICLE, taxonomyVersion: '2026-05-01', fields: ['NoSuchElement'] },
      'its fields: entry 1 is not a field the 2026-05-01 taxonomy labels',
    ],
    [
      { ...ARTICLE, locales: { ro: { ...text('Titlu'), sections: [{ heading: 'A', body: 'B', disclosed: false, summary: 'C' }] } } },
      'in ro: its section 1 has a summary, which only a disclosed section draws',
    ],
    [
      { ...ARTICLE, locales: { ro: { ...text('Titlu'), sections: [{ heading: 'A', body: 'B', disclosed: true, summary: 'C\nD' }] } } },
      'in ro: its section 1 its summary is more than one line',
    ],
  ])('refuses %j: %s', (payload, fault) => {
    expect(helpArticleRefusal(payload)).toEqual(expect.stringContaining(fault));
  });
});
