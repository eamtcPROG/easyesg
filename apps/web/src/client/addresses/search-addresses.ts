import { readResultList, type AddressMatch, type NearbyPoint, type SearchAddressesRequest } from '@easyesg/contracts';

/**
 * `POST /api/v1/addresses/search` from the browser, through the token-attaching pass-through (task 292;
 * `architecture.md` §12.5.6's task-292 row) — the addresses a site or a subsidiary is chosen from.
 *
 * **A POST for a read**: what a reader types may be where somebody lives, and an address travels in a body so that no
 * log keeps it (NFR-30).
 *
 * **It answers the matches or `null`, never throws**: `null` is *the search cannot be reached*, whichever way it was
 * lost, and the reader fills the fields by hand.
 */
const SEARCH_PASS_THROUGH = '/api/v1/addresses/search';

export async function searchAddresses(input: {
  readonly query: string;
  /** Where the company is already known to be; what is near it comes first. */
  readonly near: NearbyPoint | null;
  readonly fetch?: typeof fetch;
}): Promise<readonly AddressMatch[] | null> {
  const send = input.fetch ?? fetch;
  const asked: SearchAddressesRequest =
    input.near === null ? { query: input.query } : { query: input.query, near: input.near };
  try {
    const response = await send(SEARCH_PASS_THROUGH, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      body: JSON.stringify(asked),
    });
    if (!response.ok) return null;
    return readResultList<AddressMatch>(await response.json(), SEARCH_PASS_THROUGH).items;
  } catch {
    return null;
  }
}
