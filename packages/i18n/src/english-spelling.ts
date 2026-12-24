/**
 * Finds the American *organization* in English a person reads, which UX-143 writes *organisation* (`design_spec.md`; the
 * project owner's answer of 21 December 2026).
 *
 * **It takes a catalogue and answers with paths**, because the words are the only place the rule holds: a key and an ICU
 * argument — `{organization}` — are code, and spelled as the code is. An argument's name is dropped before the text is
 * read; what its branches say is not.
 *
 * Here for `findInternalIdentifiers`' reason: this package owns locale content, and each workspace points the check at
 * its own catalogue.
 */
const AMERICAN = /organiz/iu;

/** An argument's name, whichever way it is used: `{organization}` and `{organizations, plural, …}`. */
const ARGUMENT = /\{\s*\w+\s*(?=[,}])/gu;

export function findAmericanSpellings(catalogue: unknown, path = ''): readonly string[] {
  if (typeof catalogue === 'string') return AMERICAN.test(catalogue.replaceAll(ARGUMENT, '{')) ? [path] : [];
  if (typeof catalogue !== 'object' || catalogue === null) return [];

  return Object.entries(catalogue).flatMap(([key, child]) =>
    findAmericanSpellings(child, path === '' ? key : `${path}.${key}`),
  );
}
