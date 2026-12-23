import type { RuleMember, RuleMessage, RuleQuestion, RulesVocabulary } from '@easyesg/contracts';

/**
 * A-05's words by the keys a set stores (task 295; OQ-43) — every table of the screen names a question, a choice, a
 * source or a message by what the api worded, and looks each up once per row. **Built once per vocabulary read**, so a
 * table of sixty rules searches no list.
 *
 * A key with no word answers `undefined`, and the screen says so in its own words: an element's key is never shown.
 */
export interface VocabularyNames {
  readonly vocabulary: RulesVocabulary;
  readonly questions: ReadonlyMap<string, RuleQuestion>;
  readonly modules: ReadonlyMap<string, string>;
  readonly sources: ReadonlyMap<string, string>;
  readonly units: ReadonlyMap<string, string>;
  readonly messages: ReadonlyMap<string, RuleMessage>;
  readonly sections: ReadonlyMap<string, RulesVocabulary['sections'][number]>;
  /** A question's choices, or its rows' members, by the list it names. */
  readonly lists: ReadonlyMap<string, readonly RuleMember[]>;
  /** A choice by the qualified name a threshold stores, whichever list it is in. */
  readonly choices: ReadonlyMap<string, string>;
}

const named = (keys: readonly { readonly key: string; readonly name: string }[]) =>
  new Map(keys.map(({ key, name }) => [key, name]));

export const vocabularyNames = (vocabulary: RulesVocabulary): VocabularyNames => ({
  vocabulary,
  questions: new Map(vocabulary.questions.map((question) => [question.key, question])),
  modules: named(vocabulary.modules),
  sources: named(vocabulary.sources),
  units: named(vocabulary.units),
  messages: new Map(vocabulary.messages.map((message) => [message.key, message])),
  sections: new Map(vocabulary.sections.map((section) => [section.key, section])),
  lists: new Map(vocabulary.memberLists.map((list) => [list.key, list.members])),
  choices: new Map(vocabulary.memberLists.flatMap((list) => list.members.map((member) => [member.qualified, member.name]))),
});

/** The member of a list a rule names bare — a row of a breakdown, a choice of a question. */
export const memberName = (
  names: Pick<VocabularyNames, 'lists'>,
  member: { readonly list: string | null | undefined; readonly key: string },
): string | undefined =>
  member.list == null ? undefined : names.lists.get(member.list)?.find((each) => each.key === member.key)?.name;
