import type { HelpArticleSummary } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { whileYouWriteOf, yesShareOf } from './while-you-write';

const article = (key: string, title: string, summary: string, modules: string[] = []): HelpArticleSummary => ({
  key,
  topic: 'first-report',
  locale: 'ro',
  title,
  summary,
  module: '',
  modules,
  readingMinutes: 3,
  publishedAt: null,
  votes: { yes: null, votes: null },
});

const RENT = article('rent', 'Chiria și energia electrică', 'Când proprietarul plătește factura de energie electrică.', ['B3']);
const SPLIT = article('split', 'Împărțirea unei facturi comune', 'Cota din factura clădirii după suprafață.', ['B3']);
const EXPORT = article('export', 'Exportul raportului', 'Cum descărcați raportul în Excel sau PDF.', ['B11']);
const LIBRARY = [EXPORT, SPLIT, RENT];

const QUESTION = 'Proprietarul primeste factura de energie electrica pentru toata cladirea si eu am doar suprafata mea';

describe('whileYouWriteOf (S-34; task 236)', () => {
  it('ranks by distinct words shared, folded, most first — and two at most', () => {
    expect(whileYouWriteOf({ question: QUESTION, articles: LIBRARY, module: null, locale: 'ro' }).map((a) => a.key)).toEqual([
      'rent',
      'split',
    ]);
  });

  it('offers nothing before the question holds ten words', () => {
    expect(whileYouWriteOf({ question: 'factura de energie electrica', articles: LIBRARY, module: null, locale: 'ro' })).toEqual([]);
  });

  it('counts no short word, so the language’s joints match nothing', () => {
    const joints = 'și de la în cu pe un o al ai ale din';
    expect(whileYouWriteOf({ question: joints, articles: LIBRARY, module: null, locale: 'ro' })).toEqual([]);
  });

  it('narrows to the chosen section where an article names it, and reads the whole library where none does', () => {
    const question = 'Cum descarc raportul meu complet in Excel pentru banca si pentru contabil astazi';
    expect(whileYouWriteOf({ question, articles: LIBRARY, module: 'B3', locale: 'ro' })).toEqual([]);
    expect(whileYouWriteOf({ question, articles: LIBRARY, module: 'C5', locale: 'ro' }).map((a) => a.key)).toEqual(['export']);
  });

  it('keeps the library’s order between articles sharing as many words', () => {
    const twin = article('twin', RENT.title, RENT.summary, ['B3']);
    expect(whileYouWriteOf({ question: QUESTION, articles: [twin, RENT], module: null, locale: 'ro' }).map((a) => a.key)).toEqual([
      'twin',
      'rent',
    ]);
  });
});

describe('yesShareOf (task 236)', () => {
  it('answers a whole percent from twenty votes, and nothing before', () => {
    expect(yesShareOf({ yes: 19, votes: 21 })).toBe(90);
    expect(yesShareOf({ yes: null, votes: null })).toBeNull();
  });
});
