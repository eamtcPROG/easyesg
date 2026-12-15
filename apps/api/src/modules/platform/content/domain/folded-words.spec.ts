import { HelpSearchWordsBlankError } from '../errors/content.errors';
import { foldedWords } from './folded-words';

describe('foldedWords', () => {
  it('records a search under its folded words', () => {
    expect(foldedWords({ text: '  Ce înseamnă   Scope 2 ', locale: 'ro' })).toBe('ce inseamna scope 2');
  });

  it('refuses words that fold to nothing', () => {
    expect(() => foldedWords({ text: '́ ̃', locale: 'ro' })).toThrow(HelpSearchWordsBlankError);
  });
});
