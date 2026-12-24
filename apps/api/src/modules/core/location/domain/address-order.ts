import type { AddressCandidate } from '@api/contracts/address-search.port';
import { addressWords } from './address-words';

/**
 * Which of the addresses found a person most likely means (task 292; `architecture.md` §12.5.6's task-292 row (5)): the
 * one in the town they typed, then the one with the number they typed, then one in Moldova, and otherwise the order the
 * search answered in. An address found twice — a building and the shop inside it, or by both spellings — is one.
 *
 * **The town outranks the number because every town has a *Strada Independenței 12***: the search weighs all the words
 * alike, and on real addresses it put the right number in the wrong village first.
 */

/** The country most sites are in, first where nothing typed tells two addresses apart. */
const HOME_COUNTRY = 'MD';

/** How well a candidate's number answers what was typed — more is better. */
const NUMBER_MATCH = { ANOTHER: 0, NONE: 1, WITH_A_LETTER: 2, EXACT: 3 } as const;
type NumberMatch = (typeof NUMBER_MATCH)[keyof typeof NUMBER_MATCH];

interface Ranked {
  readonly candidate: AddressCandidate;
  /** Compared left to right, the larger first. */
  readonly rank: readonly number[];
}

export function inOrder(input: {
  /** What was typed, in Romanian letters. */
  readonly typed: string;
  /** What each spelling asked found, each in the search's own order. */
  readonly found: readonly (readonly AddressCandidate[])[];
}): AddressCandidate[] {
  const typed = addressWords(input.typed);
  const best = new Map<string, Ranked>();
  for (const candidates of input.found) {
    candidates.forEach((candidate, position) => {
      const ranked = {
        candidate,
        rank: [
          isTyped(candidate.settlement, typed) ? 1 : 0,
          numberMatch(candidate, typed),
          candidate.countryCode === HOME_COUNTRY ? 1 : 0,
          -position,
        ],
      };
      const same = identity(candidate);
      const known = best.get(same);
      if (known === undefined || compare(ranked, known) < 0) best.set(same, ranked);
    });
  }
  return [...best.values()].sort(compare).map(({ candidate }) => candidate);
}

const compare = (one: Ranked, other: Ranked): number => {
  const at = one.rank.findIndex((value, index) => value !== other.rank[index]);
  return at === -1 ? 0 : other.rank[at] - one.rank[at];
};

/** The postal code is left out: one building is held under two, and the street, number and town settle which it is. */
const identity = ({ street, houseNumber, settlement, district }: AddressCandidate): string =>
  [street, houseNumber, settlement, district].map((part) => addressWords(part ?? '').join(' ')).join('|');

const isTyped = (name: string, typed: readonly string[]): boolean => addressWords(name).every((word) => typed.includes(word));

function numberMatch({ street, houseNumber }: AddressCandidate, typed: readonly string[]): NumberMatch {
  if (houseNumber === null) return NUMBER_MATCH.NONE;
  const inStreet = addressWords(street ?? '');
  const numbers = typed.filter((word) => /^\d/u.test(word) && !inStreet.includes(word));
  const number = addressWords(houseNumber).join(' ');
  if (numbers.includes(number)) return NUMBER_MATCH.EXACT;
  const lettered = numbers.some((typedNumber) => number.startsWith(typedNumber) && !/^\d/u.test(number.slice(typedNumber.length)));
  return lettered ? NUMBER_MATCH.WITH_A_LETTER : NUMBER_MATCH.ANOTHER;
}
