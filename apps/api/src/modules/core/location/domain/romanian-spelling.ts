import { addressWords } from './address-words';
import { respellWord } from './respell-word';
import { RUSSIAN_STREETS, RUSSIAN_TOWNS } from './russian-names';

/**
 * An address typed in Russian, as the same address in Romanian (task 292; `architecture.md` §12.5.6's task-292 row (4)):
 * the kinds of street and the months translated, a town or street whose Russian name is another word looked up, and
 * every other word respelled. It is asked for **beside** what was typed and never instead of it, since the map data
 * names many streets in Russian itself.
 */

/** Written with a hyphen, which would otherwise cut them into two words that mean nothing. */
const HYPHENATED: readonly { readonly from: RegExp; readonly to: string }[] = [
  { from: /(?<!\p{L})б-р(?!\p{L})/giu, to: 'бульвар' },
  { from: /(?<!\p{L})пр-к?т(?!\p{L})/giu, to: 'проспект' },
];

/** A kind of street the search tells apart, and the words for street, town and house, which it does not need. */
const WORDS: ReadonlyMap<string, string> = new Map([
  ['улица', ''],
  ['ул', ''],
  ['стр', ''],
  ['город', ''],
  ['гор', ''],
  ['г', ''],
  ['село', ''],
  ['с', ''],
  ['дом', ''],
  ['д', ''],
  ['бульвар', 'bulevardul'],
  ['бул', 'bulevardul'],
  ['проспект', 'bulevardul'],
  ['просп', 'bulevardul'],
  ['пр', 'bulevardul'],
  ['переулок', 'stradela'],
  ['пер', 'stradela'],
  ['площадь', 'piata'],
  ['пл', 'piata'],
  ['шоссе', 'soseaua'],
  ['аллея', 'aleea'],
  ['января', 'ianuarie'],
  ['февраля', 'februarie'],
  ['марта', 'martie'],
  ['апреля', 'aprilie'],
  ['мая', 'mai'],
  ['июня', 'iunie'],
  ['июля', 'iulie'],
  ['августа', 'august'],
  ['сентября', 'septembrie'],
  ['октября', 'octombrie'],
  ['ноября', 'noiembrie'],
  ['декабря', 'decembrie'],
]);

/** The longest listed name is tried first, so *Новые Каракушаны* is not read as *Новые* and a village of another name. */
const LONGEST_NAME = Math.max(...[...RUSSIAN_STREETS.keys(), ...RUSSIAN_TOWNS.keys()].map((name) => name.split(' ').length));

const RUSSIAN_LETTERS = /\p{Script=Cyrillic}/u;

export const isInRussianLetters = (text: string): boolean => RUSSIAN_LETTERS.test(text);

export function respellInRomanian(text: string): string {
  const typed = HYPHENATED.reduce((words, { from, to }) => words.replace(from, to), text)
    .split(/[^\p{L}\p{M}\p{N}/]+/u)
    .filter((word) => word !== '');
  // Compared without marks, as the listed names are; respelled from what was typed, where й and ё still differ from и and е.
  const plain = typed.map((word) => addressWords(word).join(''));
  const respelled: string[] = [];
  let at = 0;
  while (at < typed.length) {
    const listed = listedNameAt(plain, at);
    respelled.push(listed?.romanian ?? WORDS.get(plain[at]) ?? respellWord(typed[at]));
    at += listed?.length ?? 1;
  }
  return addressWords(respelled.join(' ')).join(' ');
}

function listedNameAt(words: readonly string[], at: number): { readonly romanian: string; readonly length: number } | null {
  for (let length = Math.min(LONGEST_NAME, words.length - at); length > 0; length -= 1) {
    const name = words.slice(at, at + length).join(' ');
    const romanian = RUSSIAN_STREETS.get(name) ?? RUSSIAN_TOWNS.get(name);
    if (romanian !== undefined) return { romanian, length };
  }
  return null;
}
