import {
  FakeOrganizationStore,
  anOrganization,
} from '@api/modules/core/organization/testing/organization.fakes';
import type {
  NaceCode,
  OrganizationVocabulary,
} from '@api/modules/core/organization/interfaces/organization-vocabulary.interface';
import { NaceCodeLookup } from './search-nace-codes.use-case';
import { NACE_SEARCH_DEFAULT_LIMIT } from '../constants/nace-search.constants';

/**
 * The search rule, arm by arm (FR-17, task 30.4.1) — pure, so every one of these is reachable
 * without a database, a request or 996 rows of configuration.
 *
 * The classifier below is a hand-built six-entry stand-in with the two properties that matter: real
 * Romanian diacritics, and one entry whose labels omit English.
 */
const CLASSIFIER: NaceCode[] = [
  { code: 'C', labels: { ro: 'Industria prelucrătoare', en: 'MANUFACTURING' } },
  { code: '10', labels: { ro: 'Industria alimentară', en: 'Manufacture of food products' } },
  { code: '10.7', labels: { ro: 'Fabricarea produselor de brutărie', en: 'Manufacture of bakery products' } },
  { code: '10.71', labels: { ro: 'Fabricarea pâinii; fabricarea prăjiturilor', en: 'Manufacture of bread' } },
  { code: '10.72', labels: { ro: 'Fabricarea biscuiţilor şi pişcoturilor', en: 'Manufacture of rusks' } },
  // Ahead of 49.41 in code order and naming transport only mid-label — the pair the ranking cases read.
  { code: '33.15', labels: { ro: 'Repararea mijloacelor de transport naval', en: 'Repair of ships' } },
  // No English: the fallback path, which no production payload exercises now that the seed carries
  // all three — and which a fourth country would reach on its first day.
  { code: '49.41', labels: { ro: 'Transporturi rutiere de mărfuri' } },
];

/** The revision after it: `10.71` renamed, `49.41` split in two, and `10.72` gone with no successor recorded. */
const LATER: NaceCode[] = [
  { code: '10.71', labels: { ro: 'Fabricarea pâinii proaspete', en: 'Manufacture of fresh bread' } },
  { code: '49.41', labels: { ro: 'Transport rutier de mărfuri' } },
  { code: '52.24', labels: { ro: 'Manipulări' } },
];
const SUCCESSORS: Readonly<Record<string, readonly string[]>> = {
  '10.71': ['10.71'],
  // The last is a code the later classifier does not hold, which nobody can be offered.
  '49.41': ['49.41', '52.24', '00.00'],
};

const vocabulary = (input: {
  readonly classifier: readonly NaceCode[] | null;
  readonly inForce: string | null;
}): OrganizationVocabulary => ({
  legalFormsFor: () => null,
  registeredLegalForms: () => [],
  legalFormMemberFor: () => null,
  naceRevisionFor: () => input.inForce,
  naceSuccessorsOf: ({ code }) => SUCCESSORS[code.code] ?? [],
  naceCodesFor: () => null,
  naceClassifierFor: ({ revision }) => (revision === '2.1' ? LATER : input.classifier),
  relationshipTypes: () => [],
});

const search = (classifier: readonly NaceCode[] | null = CLASSIFIER, inForce: string | null = '2') => {
  const organizations = new FakeOrganizationStore(anOrganization({ countryCode: 'MD' }));
  return new NaceCodeLookup(organizations, vocabulary({ classifier, inForce }));
};

/** A match of the revision in force, as the picker offers it. */
const offered = (code: string, label: string) => ({ key: `2:${code}`, code, label, successors: null });

const run = (query: string, locale = 'ro', limit = NACE_SEARCH_DEFAULT_LIMIT) =>
  search().search({ query, locale, limit });

describe('NaceCodeLookup — search (FR-17)', () => {
  it('matches a code by its digits, ignoring how the reader punctuated it', async () => {
    // One query written three ways: the picker must not ask somebody to type the dot.
    for (const typed of ['10.71', '1071', '10 71']) {
      const matches = await run(typed);
      expect(matches.map((m) => m.code)).toEqual(['10.71']);
    }
  });

  it('matches a code prefix, keeping the classifier’s own hierarchy', async () => {
    const matches = await run('10.7');
    expect(matches.map((m) => m.code)).toEqual(['10.7', '10.71', '10.72']);
  });

  it('matches a label without its diacritics, which is how people type', async () => {
    // `brutarie` for *brutărie* — the reason the fold exists. Without it this answers nothing, and
    // the picker looks broken to the majority of its users.
    const matches = await run('brutarie');
    expect(matches.map((m) => m.code)).toEqual(['10.7']);
  });

  it('matches a label case-insensitively in the reader’s own language', async () => {
    expect((await run('BAKERY', 'en')).map((m) => m.code)).toEqual(['10.7']);
    expect((await run('pâinii')).map((m) => m.code)).toEqual(['10.71']);
  });

  it('puts code matches before label matches', async () => {
    // `10` is a code prefix for three entries AND appears in no label, so the ordering is visible
    // only with a query that is both — `C` matches the section's code and `prelucrătoare`'s label.
    const matches = await run('c');
    expect(matches[0].code).toBe('C');
  });

  it('falls back to a label it has when the reader’s locale is missing', async () => {
    // OQ-43's trade: a value registered ahead of its wording renders what there is. Asking in
    // English for an entry that carries only Romanian answers the Romanian rather than hiding it.
    const matches = await run('rutiere', 'en');
    expect(matches).toEqual([offered('49.41', 'Transporturi rutiere de mărfuri')]);
  });

  it('answers the first classes for an empty query, and nothing above a class', async () => {
    // The picker's first focus (28 Sep 2026). The section, the division and the group come first in
    // code order and are left out: B1 exports a four-character code, so the easiest pick must be one.
    await expect(run('')).resolves.toEqual([
      offered('10.71', 'Fabricarea pâinii; fabricarea prăjiturilor'),
      offered('10.72', 'Fabricarea biscuiţilor şi pişcoturilor'),
      offered('33.15', 'Repararea mijloacelor de transport naval'),
      offered('49.41', 'Transporturi rutiere de mărfuri'),
    ]);
    expect((await run('   ', 'ro', 2)).map((m) => m.code)).toEqual(['10.71', '10.72']);
  });

  it('matches the words typed in any order', async () => {
    expect((await run('prajiturilor fabricarea')).map((m) => m.code)).toEqual(['10.71']);
  });

  it('matches a word typed without the ending the label inflects it with', async () => {
    // *pâine* typed, *pâinii* written — Romanian inflects at the end, and a reader types the base form.
    expect((await run('paine')).map((m) => m.code)).toEqual(['10.71']);
    // Four letters or fewer keep every one: a stem of two would match half the classifier.
    expect(await run('pax')).toEqual([]);
  });

  it('ranks a label that begins with the query above one that merely holds it', async () => {
    // 33.15 comes first in code order and names transport mid-label; 49.41 begins with it.
    expect((await run('transport')).map((m) => m.code)).toEqual(['49.41', '33.15']);
  });

  it('ranks a whole-word match above a stem match, whatever the classifier order', async () => {
    // `manufacture` begins four English labels, and reaches the section's *manufacturing*, listed
    // first, only through its stem `manufactu` — so the section moves to the end.
    expect((await run('manufacture', 'en')).map((m) => m.code)).toEqual(['10', '10.7', '10.71', '10.72', 'C']);
  });

  it('still answers a match inside a word, after every better one', async () => {
    // `ansport` begins no word and is no stem of one; it is inside both transport labels.
    expect((await run('ansport')).map((m) => m.code)).toEqual(['33.15', '49.41']);
  });

  it('bounds the answer, and clamps a limit outside the permitted range', async () => {
    expect(await run('10', 'ro', 2)).toHaveLength(2);
    // Above the maximum and below the minimum both land inside it rather than refusing: a picker
    // asking for too much is a caller to correct, not a reader to fail.
    expect((await run('10', 'ro', 9999)).length).toBeLessThanOrEqual(50);
    expect((await run('10', 'ro', 0)).length).toBeGreaterThan(0);
  });

  it('answers nothing where the country registers no classifier', async () => {
    // §7.2's distinction: the platform does not operate there. Not an error, and not an empty
    // classifier either — the picker simply offers nothing to a country nobody registered.
    await expect(
      search(null).search({ query: 'brutarie', locale: 'ro', limit: NACE_SEARCH_DEFAULT_LIMIT }),
    ).resolves.toEqual([]);
  });
});

describe('NaceCodeLookup — resolve (FR-17, task 30.4.2)', () => {
  const resolve = (codes: string[], locale = 'ro') => search().resolve({ codes, locale });

  it('answers the words for codes a record already holds, in the caller’s order', async () => {
    // The record's order, not the classifier's: this is rendering one entity's own list, and
    // re-sorting it would silently reorder what the reader entered.
    await expect(resolve(['10.72', '10.71'])).resolves.toEqual([
      offered('10.72', 'Fabricarea biscuiţilor şi pişcoturilor'),
      offered('10.71', 'Fabricarea pâinii; fabricarea prăjiturilor'),
    ]);
  });

  it('matches exactly, where search matches a prefix', async () => {
    // The reason this is a second flow rather than a search per code: `10.7` searched answers
    // three rows, and resolved answers the one that was asked for.
    await expect(resolve(['10.7'])).resolves.toEqual([
      offered('10.7', 'Fabricarea produselor de brutărie'),
    ]);
  });

  it('drops a code the classifier no longer carries rather than inventing a label', async () => {
    // AD-4 lets the set move without a redeploy, so a stored code with no entry is a real state.
    // The screen still holds the code; a label made up here would make a retired entry look live.
    await expect(resolve(['10.71', '99.99'])).resolves.toEqual([
      offered('10.71', 'Fabricarea pâinii; fabricarea prăjiturilor'),
    ]);
  });

  it('falls back to a language the entry does carry', async () => {
    await expect(resolve(['49.41'], 'en')).resolves.toEqual([
      offered('49.41', 'Transporturi rutiere de mărfuri'),
    ]);
  });

  it('answers nothing for no codes, and reads no classifier to say so', async () => {
    await expect(resolve([])).resolves.toEqual([]);
  });
});

describe('NaceCodeLookup — on the day a new revision is in force (task 297)', () => {
  const later = search(CLASSIFIER, '2.1');

  it('offers the revision in force, and none of the one before it', async () => {
    const matches = await later.search({ query: '', locale: 'ro', limit: NACE_SEARCH_DEFAULT_LIMIT });
    expect(matches.map((m) => m.key)).toEqual(['2.1:10.71', '2.1:49.41', '2.1:52.24']);
    expect(matches.map((m) => m.successors)).toEqual([null, null, null]);
  });

  it('names a recorded code in its own revision, with what it became in the one in force', async () => {
    await expect(later.resolve({ codes: ['2:10.71', '2:49.41'], locale: 'ro' })).resolves.toEqual([
      {
        ...offered('10.71', 'Fabricarea pâinii; fabricarea prăjiturilor'),
        successors: [{ key: '2.1:10.71', code: '10.71', label: 'Fabricarea pâinii proaspete' }],
      },
      {
        ...offered('49.41', 'Transporturi rutiere de mărfuri'),
        successors: [
          { key: '2.1:49.41', code: '49.41', label: 'Transport rutier de mărfuri' },
          { key: '2.1:52.24', code: '52.24', label: 'Manipulări' },
        ],
      },
    ]);
  });

  it('answers an empty list where the correspondence does not say, so the screen still asks', async () => {
    // Null would read as a code of the revision in force, and nobody would be asked to replace it.
    await expect(later.resolve({ codes: ['2:10.72'], locale: 'ro' })).resolves.toEqual([
      { ...offered('10.72', 'Fabricarea biscuiţilor şi pişcoturilor'), successors: [] },
    ]);
  });

  it('reads a code recorded without a revision as the one there was, never as the one in force', async () => {
    const [match] = await later.resolve({ codes: ['10.71'], locale: 'ro' });
    expect(match).toMatchObject({ key: '2:10.71', label: 'Fabricarea pâinii; fabricarea prăjiturilor' });
  });

  it('offers nothing where the country adopts no revision, and still names what a record holds', async () => {
    const none = search(CLASSIFIER, null);
    await expect(none.search({ query: '', locale: 'ro', limit: 10 })).resolves.toEqual([]);
    await expect(none.resolve({ codes: ['2:10.71'], locale: 'ro' })).resolves.toEqual([
      offered('10.71', 'Fabricarea pâinii; fabricarea prăjiturilor'),
    ]);
  });
});
