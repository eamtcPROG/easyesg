import { describe, expect, it } from 'vitest';
import { BALTI_BUILDING, VILLAGE } from '@/test/site-fixture';
import {
  ADDRESS_SEARCH_EVENT,
  SEARCH_STANDING,
  addressSearchReducer,
  asksFor,
  initialAddressSearch,
  isLookingUp,
  type AddressSearchEvent,
  type AddressSearchState,
} from './address-search-state';

const after = (events: readonly AddressSearchEvent[], start: AddressSearchState = initialAddressSearch('')) =>
  events.reduce(addressSearchReducer, start);

const typed = (query: string, asked: number) => ({ kind: ADDRESS_SEARCH_EVENT.TYPED, query, asked }) as const;
const answered = (asked: number, matches: readonly (typeof BALTI_BUILDING)[] | null) =>
  ({ kind: ADDRESS_SEARCH_EVENT.ANSWERED, asked, matches }) as const;

/** The address search as one value (task 292): what is typed, which answer is kept, and when it cannot be reached. */
describe('addressSearchReducer', () => {
  it('asks nothing until there is a word to look for', () => {
    expect(asksFor(' s ')).toBeNull();
    expect(asksFor(' str ')).toBe('str');
    expect(after([typed('s', 1)]).standing).toBe(SEARCH_STANDING.IDLE);
  });

  it('sends no more than the api reads', () => {
    expect(asksFor('a'.repeat(250))).toHaveLength(200);
  });

  it('keeps the latest search’s answer, never a slower earlier one’s', () => {
    const state = after([typed('stra', 1), typed('strada', 2), answered(2, [BALTI_BUILDING]), answered(1, [VILLAGE])]);
    expect(state).toMatchObject({ standing: SEARCH_STANDING.ANSWERED, matches: [BALTI_BUILDING] });
  });

  it('keeps the last answer on screen while the next is out', () => {
    const state = after([typed('stra', 1), answered(1, [BALTI_BUILDING]), typed('strada', 2)]);
    expect(isLookingUp(state)).toBe(true);
    expect(state.matches).toEqual([BALTI_BUILDING]);
  });

  it('says it cannot be reached, and is asked again by the next letter', () => {
    const lost = after([typed('stra', 1), answered(1, null)]);
    expect(lost).toMatchObject({ standing: SEARCH_STANDING.UNREACHABLE, matches: [] });
    expect(after([typed('strada', 2)], lost).standing).toBe(SEARCH_STANDING.UNREACHABLE);
    expect(after([typed('strada', 2), answered(2, [BALTI_BUILDING])], lost).standing).toBe(SEARCH_STANDING.ANSWERED);
  });

  it('holds the chosen address and stops looking', () => {
    const state = after([
      typed('stra', 1),
      answered(1, [BALTI_BUILDING, VILLAGE]),
      { kind: ADDRESS_SEARCH_EVENT.CHOSEN, position: 0, text: 'Strada Independenței 12, Bălți', asked: 2 },
    ]);
    expect(state).toMatchObject({ query: 'Strada Independenței 12, Bălți', chosen: 0 });
    expect(isLookingUp(state)).toBe(false);
    expect(after([answered(1, [VILLAGE])], state).matches).toEqual([BALTI_BUILDING, VILLAGE]);
  });

  it('forgets the choice and the matches once the box is emptied', () => {
    const state = after([typed('stra', 1), answered(1, [BALTI_BUILDING]), typed('', 2)]);
    expect(state).toMatchObject({ query: '', matches: [], chosen: null, standing: SEARCH_STANDING.IDLE });
  });

  it('takes an answer the store served, and forgets a choice only where it says something else', () => {
    const chosen = after([
      typed('stra', 1),
      answered(1, [BALTI_BUILDING]),
      { kind: ADDRESS_SEARCH_EVENT.CHOSEN, position: 0, text: 'Strada Independenței 12, Bălți', asked: 2 },
    ]);
    const served = (text: string) => after([{ kind: ADDRESS_SEARCH_EVENT.SERVED, text }], chosen);
    expect(served('Strada Independenței 12, Bălți').chosen).toBe(0);
    expect(served('Strada Gării 8')).toMatchObject({ query: 'Strada Gării 8', chosen: null });
  });
});
