import type { AddressCandidate, AddressQuery, AddressSearch } from '@api/contracts/address-search.port';
import { inOrder } from '../domain/address-order';
import { isInRussianLetters, respellInRomanian } from '../domain/romanian-spelling';
import { AddressSearchUnavailableError } from '../errors/location.errors';

export type SearchAddressesCommand = AddressQuery;

/** What a list beneath a field shows without scrolling; past it, one more word finds the address sooner. */
const OFFERED = 6;

/**
 * A site found by its address (task 292; UC-19; `architecture.md` §12.5.6's task-292 row (4)): what was typed is asked
 * as it is and, where it is in Russian, asked again respelled in Romanian — side by side, since either may be the one
 * that finds it — and the likeliest six of what both found are offered.
 */
export class SearchAddresses {
  constructor(private readonly addresses: AddressSearch) {}

  async execute({ text, near }: SearchAddressesCommand): Promise<AddressCandidate[]> {
    const inRomanian = isInRussianLetters(text) ? respellInRomanian(text) : text;
    const spellings = inRomanian === text ? [text] : [text, inRomanian];
    let found: readonly (readonly AddressCandidate[])[];
    try {
      found = await Promise.all(spellings.map((spelling) => this.addresses.find({ text: spelling, near })));
    } catch (error) {
      throw new AddressSearchUnavailableError(error);
    }
    return inOrder({ typed: inRomanian, found }).slice(0, OFFERED);
  }
}
