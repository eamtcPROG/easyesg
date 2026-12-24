/**
 * One Russian word as Romanian spells it (task 292; `architecture.md` §12.5.6's task-292 row (4)) — *Хынчешты* is
 * *Hîncești*. Moldova's streets are signed in both, and the Russian form is most often the Romanian one written by ear,
 * so undoing it letter by letter finds the name; a name that is another word altogether is `russian-names.ts`'s.
 *
 * **It is not a transliteration standard.** Those write Russian words for a reader of Latin letters (*Khyncheshty*);
 * this writes back the Romanian word the Russian letters stood for.
 */

/** Tried in order at each letter, over the whole word, so a rule may look at what stands before and after. */
const RULES: readonly { readonly from: RegExp; readonly to: string }[] = [
  { from: /кс/y, to: 'x' },
  { from: /к(?=[еиь])/y, to: 'ch' },
  { from: /к/y, to: 'c' },
  { from: /г(?=[еи])/y, to: 'gh' },
  { from: /г/y, to: 'g' },
  { from: /джа/y, to: 'gea' },
  { from: /дж(?=[еи])/y, to: 'g' },
  { from: /джь?/y, to: 'gi' },
  { from: /ч[ая]/y, to: 'cea' },
  { from: /ч(?=[еи])/y, to: 'c' },
  { from: /чь?/y, to: 'ci' },
  { from: /ы$/y, to: 'i' },
  { from: /ы/y, to: 'î' },
  { from: /ь$/y, to: 'i' },
  { from: /ь/y, to: '' },
  { from: /(?<=и)я/y, to: 'a' },
  { from: /(?<=^|[аеёоуыэюяь])я/y, to: 'ia' },
  { from: /я/y, to: 'ea' },
  { from: /(?<=[аеёоуыэюяь])е/y, to: 'ie' },
  { from: /^э/y, to: 'e' },
  { from: /э/y, to: 'ă' },
];

const LETTERS: ReadonlyMap<string, string> = new Map(
  Object.entries({
    а: 'a', б: 'b', в: 'v', д: 'd', е: 'e', ё: 'io', ж: 'j', з: 'z', и: 'i', й: 'i', л: 'l', м: 'm', н: 'n', о: 'o',
    п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ț', ш: 'ș', щ: 'șt', ъ: '', ю: 'iu', ӂ: 'g',
  }),
);

const RUSSIAN_LETTER = /\p{Script=Cyrillic}/u;

export function respellWord(word: string): string {
  if (!RUSSIAN_LETTER.test(word)) return word;
  const letters = word.toLowerCase();
  let respelled = '';
  let at = 0;
  while (at < letters.length) {
    const rule = RULES.find(({ from }) => {
      from.lastIndex = at;
      return from.test(letters);
    });
    if (rule === undefined) {
      const letter = letters.charAt(at);
      respelled += LETTERS.get(letter) ?? letter;
      at += 1;
    } else {
      respelled += rule.to;
      at = rule.from.lastIndex;
    }
  }
  return respelled;
}
