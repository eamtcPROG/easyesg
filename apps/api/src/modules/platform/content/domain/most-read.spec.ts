import { mostRead, mostReadFrom } from './most-read';

const library = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'].map((key) => ({ key }));
const keys = (articles: readonly { key: string }[]) => articles.map((article) => article.key);

describe('mostRead', () => {
  it('ranks by readings, most first, and keeps five', () => {
    const counted = [
      { key: 'seventh', readings: 9 },
      { key: 'second', readings: 2 },
      { key: 'third', readings: 7 },
      { key: 'first', readings: 1 },
      { key: 'fifth', readings: 4 },
      { key: 'sixth', readings: 3 },
    ];
    expect(keys(mostRead({ counted, library, limit: 5 }))).toEqual(['seventh', 'third', 'fifth', 'sixth', 'second']);
  });

  it('breaks a tie by the library’s order, whatever order the counts came in', () => {
    const counted = [
      { key: 'fourth', readings: 3 },
      { key: 'second', readings: 3 },
      { key: 'sixth', readings: 3 },
    ];
    expect(keys(mostRead({ counted, library, limit: 5 }))).toEqual(['second', 'fourth', 'sixth']);
  });

  it('leaves out an article not in the library, and lists none where nothing was read', () => {
    expect(keys(mostRead({ counted: [{ key: 'withdrawn', readings: 50 }, { key: 'third', readings: 1 }], library, limit: 5 }))).toEqual([
      'third',
    ]);
    expect(mostRead({ counted: [], library, limit: 5 })).toEqual([]);
  });

  it('moves an article up as it is read', () => {
    const before = [
      { key: 'first', readings: 4 },
      { key: 'second', readings: 3 },
    ];
    expect(keys(mostRead({ counted: before, library, limit: 5 }))).toEqual(['first', 'second']);
    const after = [before[0], { key: 'second', readings: 5 }];
    expect(keys(mostRead({ counted: after, library, limit: 5 }))).toEqual(['second', 'first']);
  });
});

describe('mostReadFrom', () => {
  it('counts today as the first of the thirty days', () => {
    expect(mostReadFrom({ today: '2026-12-01', days: 30 })).toBe('2026-11-02');
    expect(mostReadFrom({ today: '2026-12-01', days: 1 })).toBe('2026-12-01');
  });
});
