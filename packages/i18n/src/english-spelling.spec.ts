import { describe, expect, it } from 'vitest';
import en from '../catalogues/en.json';
import { findAmericanSpellings } from './english-spelling.js';

describe('English writes organisation (UX-143)', () => {
  it('names each message that spells it with a z', () => {
    expect(
      findAmericanSpellings({
        organization: { title: 'Your organisation', body: 'Your organization’s report', list: ['fine', 'Organizations'] },
      }),
    ).toEqual(['organization.body', 'organization.list.1']);
  });

  it('reads the words and not an argument’s name', () => {
    expect(findAmericanSpellings({ a: '{organization} asks', b: '{organizations, plural, one {# client} other {# clients}}' })).toEqual([]);
    expect(findAmericanSpellings({ c: '{count, plural, one {# organization} other {# clients}}' })).toEqual(['c']);
  });

  it('finds none in the messages the api sends', () => {
    expect(findAmericanSpellings(en)).toEqual([]);
  });
});
