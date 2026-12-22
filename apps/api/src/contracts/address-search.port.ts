/**
 * Finding an address by what a person typed, behind a port (task 292; P-7; `architecture.md` §12.5.6's task-292 row
 * (1)) — the platform's own search over the map data it holds, so no address a member types reaches anybody else and no
 * search engine is named outside its adapter.
 *
 * **It answers candidates in its own order and judges none of them**: which one a person most likely means is
 * `core/location`'s, since only that knows both ways an address may have been typed.
 */

/** A place on the map, in degrees. */
export interface MapPoint {
  readonly latitude: number;
  readonly longitude: number;
}

/** What a candidate is: a building, a street with no number given, or a town or a village as a whole. */
export const ADDRESS_KIND = { HOUSE: 'house', STREET: 'street', SETTLEMENT: 'settlement' } as const;
export type AddressKind = (typeof ADDRESS_KIND)[keyof typeof ADDRESS_KIND];

/** One address the map data holds, its names in Romanian — or as signed, where the data has no Romanian one. */
export interface AddressCandidate {
  readonly kind: AddressKind;
  /** The street, its kind included; `null` for a settlement. */
  readonly street: string | null;
  /** The building's number; `null` where the candidate is no building. */
  readonly houseNumber: string | null;
  readonly settlement: string;
  /** The district or county around the settlement, which is what tells two villages of one name apart. */
  readonly district: string | null;
  readonly postalCode: string | null;
  /** ISO 3166 alpha-2, in capitals. */
  readonly countryCode: string;
  readonly point: MapPoint;
}

export interface AddressQuery {
  readonly text: string;
  /** Where the member's other site is: of addresses alike, the nearer comes first. */
  readonly near: MapPoint | null;
}

export interface AddressSearch {
  /** The candidates for one spelling of an address, best first. Rejects where the search cannot be asked. */
  find(query: AddressQuery): Promise<readonly AddressCandidate[]>;
}

export const ADDRESS_SEARCH = Symbol('ADDRESS_SEARCH');
