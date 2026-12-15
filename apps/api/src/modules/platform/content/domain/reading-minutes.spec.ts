import type { HelpArticleText } from './help-article';
import { readingMinutes } from './reading-minutes';

const words = (count: number): string => Array.from({ length: count }, () => 'cuvânt').join(' ');

const article = (input: { summary: string; bodies: readonly string[]; disclosedSummary?: string }): HelpArticleText => ({
  title: words(500),
  summary: input.summary,
  module: 'B3 · Energie',
  sections: input.bodies.map((body, index) => ({
    heading: 'Titlu',
    body,
    disclosed: index === 0 && input.disclosedSummary !== undefined,
    summary: index === 0 ? (input.disclosedSummary ?? null) : null,
  })),
});

describe('readingMinutes', () => {
  it('is never less than one minute', () => {
    expect(readingMinutes(article({ summary: 'Scurt.', bodies: ['Da.'] }))).toBe(1);
  });

  it('counts 200 words as one minute and 201 as two — rounded up, the title left out', () => {
    // One word of summary, one heading word per section: 198 + 1 + 1 = 200.
    expect(readingMinutes(article({ summary: 'Pe', bodies: [words(198)] }))).toBe(1);
    expect(readingMinutes(article({ summary: 'Pe', bodies: [words(199)] }))).toBe(2);
  });

  it('counts a disclosed section and its summary, which print and are read once opened', () => {
    expect(readingMinutes(article({ summary: 'Pe', bodies: [words(197)], disclosedSummary: 'unu' }))).toBe(1);
    expect(readingMinutes(article({ summary: 'Pe', bodies: [words(197)], disclosedSummary: 'unu doi' }))).toBe(2);
  });

  it('counts no Markdown mark as a word, and a hyphenated or coded word once', () => {
    const marks = '| **a** | b |\n| --- | --- |\n> [!WARNING]\n> - floor-area\n> B3';
    // a, b, WARNING, floor-area, B3 — five; the summary one and the heading one make seven.
    const seven = article({ summary: 'Pe', bodies: [marks] });
    const padded = article({ summary: 'Pe', bodies: [`${marks} ${words(193)}`] });
    expect(readingMinutes(seven)).toBe(1);
    expect(readingMinutes(padded)).toBe(1);
    expect(readingMinutes(article({ summary: 'Pe', bodies: [`${marks} ${words(194)}`] }))).toBe(2);
  });
});
