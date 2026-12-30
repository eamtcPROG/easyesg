import type { AddressMatch } from '@easyesg/contracts';

/**
 * The address search, as one value and the events that move it (task 292) — for a site's search and a subsidiary's.
 *
 * **Each search carries the number it was asked under and only the latest one's answer is kept**, the activity picker's
 * rule and its reason: answers arrive out of order. The last answer stays on screen while the next is out.
 *
 * **Unreachable is a standing, not an empty answer.** *Nothing found* sends the reader back to their spelling; *cannot
 * be reached* sends them to the fields, which take the address by hand — so the two may never read alike. It stands
 * until a search answers, rather than blinking away at the next letter.
 *
 * **A choice holds the box and ends the search**: what is still out answers a question the reader has settled.
 */
export const SEARCH_STANDING = {
  /** Nothing to look for yet. */
  IDLE: 'idle',
  /** The latest answer kept, which may hold nothing. */
  ANSWERED: 'answered',
  /** The search could not be reached. */
  UNREACHABLE: 'unreachable',
} as const;

export const ADDRESS_SEARCH_EVENT = {
  /** The reader changed what the box holds; a search for it leaves under `asked` where there is a word to look for. */
  TYPED: 'typed',
  /** A search came back, with `null` for one that could not be reached. */
  ANSWERED: 'answered',
  /** The reader chose the match at `position`, and `text` is what the box says for it. */
  CHOSEN: 'chosen',
  /** The answer the box stands for arrived from the store — a subsidiary's address, whose box is its field. */
  SERVED: 'served',
} as const;

export type AddressSearchEvent =
  | { readonly kind: typeof ADDRESS_SEARCH_EVENT.TYPED; readonly query: string; readonly asked: number }
  | {
      readonly kind: typeof ADDRESS_SEARCH_EVENT.ANSWERED;
      readonly asked: number;
      readonly matches: readonly AddressMatch[] | null;
    }
  | {
      readonly kind: typeof ADDRESS_SEARCH_EVENT.CHOSEN;
      readonly position: number;
      readonly text: string;
      readonly asked: number;
    }
  | { readonly kind: typeof ADDRESS_SEARCH_EVENT.SERVED; readonly text: string };

export interface AddressSearchState {
  readonly query: string;
  readonly standing: (typeof SEARCH_STANDING)[keyof typeof SEARCH_STANDING];
  /** The latest answer kept — to the search still out, or to the one before it. */
  readonly matches: readonly AddressMatch[];
  /** Which of them the box holds, or `null`. */
  readonly chosen: number | null;
  /** The number of the latest search, and of the latest that came back. */
  readonly asked: number;
  readonly answered: number;
}

export const initialAddressSearch = (query: string): AddressSearchState => ({
  query,
  standing: SEARCH_STANDING.IDLE,
  matches: [],
  chosen: null,
  asked: 0,
  answered: 0,
});

/** The api reads between two characters and two hundred: one letter names no address. */
const SHORTEST = 2;
const LONGEST = 200;

/** What a search for this text sends, or `null` where there is no word to look for yet. */
export function asksFor(query: string): string | null {
  const words = query.trim();
  return words.length < SHORTEST ? null : words.slice(0, LONGEST);
}

export const isLookingUp = (state: AddressSearchState): boolean => state.answered < state.asked;

export function addressSearchReducer(state: AddressSearchState, event: AddressSearchEvent): AddressSearchState {
  switch (event.kind) {
    case ADDRESS_SEARCH_EVENT.TYPED:
      return asksFor(event.query) === null
        ? { ...initialAddressSearch(event.query), asked: event.asked, answered: event.asked }
        : { ...state, query: event.query, chosen: null, asked: event.asked };
    case ADDRESS_SEARCH_EVENT.ANSWERED:
      if (event.asked !== state.asked) return state;
      return {
        ...state,
        standing: event.matches === null ? SEARCH_STANDING.UNREACHABLE : SEARCH_STANDING.ANSWERED,
        matches: event.matches ?? [],
        answered: event.asked,
      };
    case ADDRESS_SEARCH_EVENT.CHOSEN:
      return { ...state, query: event.text, chosen: event.position, asked: event.asked, answered: event.asked };
    case ADDRESS_SEARCH_EVENT.SERVED:
      return event.text === state.query ? state : { ...state, query: event.text, chosen: null };
  }
}
