import type { RulesVocabulary } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { memberName, vocabularyNames } from './vocabulary-names';

const VOCABULARY: RulesVocabulary = {
  modules: [{ key: 'B1', name: 'Baza de întocmire' }],
  questions: [],
  memberLists: [
    { key: 'forms', members: [{ key: 'OtherMember', name: 'Altă formă', qualified: 'vsme:OtherMember' }] },
    { key: 'fuels', members: [{ key: 'OtherMember', name: 'Alt combustibil', qualified: 'fuels:OtherMember' }] },
  ],
  sections: [{ key: 'nace:NACE_A', code: 'A', name: 'Agricultură' }],
  sources: [{ key: 'diesel', name: 'Motorină' }],
  units: [],
  messages: [],
};

describe('the words by their keys', () => {
  const names = vocabularyNames(VOCABULARY);

  it('names a source, a module and a section, and leaves a key with no word unnamed', () => {
    expect(names.sources.get('diesel')).toBe('Motorină');
    expect(names.modules.get('B1')).toBe('Baza de întocmire');
    expect(names.sections.get('nace:NACE_A')?.code).toBe('A');
    expect(names.sources.get('peat')).toBeUndefined();
  });

  it('tells two lists’ members of one bare name apart, by the list or by the qualified name', () => {
    expect(memberName(names, { list: 'forms', key: 'OtherMember' })).toBe('Altă formă');
    expect(memberName(names, { list: 'fuels', key: 'OtherMember' })).toBe('Alt combustibil');
    expect(names.choices.get('fuels:OtherMember')).toBe('Alt combustibil');
    expect(memberName(names, { list: null, key: 'OtherMember' })).toBeUndefined();
  });
});
