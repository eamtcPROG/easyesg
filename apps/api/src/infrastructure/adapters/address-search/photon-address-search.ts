import {
  ADDRESS_KIND,
  type AddressCandidate,
  type AddressKind,
  type AddressQuery,
  type AddressSearch,
} from '@api/contracts/address-search.port';

export interface PhotonAddressSearchOptions {
  /** Where the search is reached, or `null` where the deployment has none. */
  readonly url: string | null;
  /** How long an answer is waited for: it is read as the member types, so a late one is no use. */
  readonly timeoutMs: number;
}


/** How the search tells a building, a street and a place of a map apart: the first two by the layer, the last by its tag. */
const LAYER = { HOUSE: 'house', STREET: 'street' } as const;
const PLACE_TAG = 'place';

/** The layers asked for; businesses, roads and rivers of no address are the rest of what the map holds. */
const LAYERS = [LAYER.HOUSE, LAYER.STREET, 'locality', 'district', 'city'];

/** More than a member is shown, since `core/location` puts the likeliest first out of what came. */
const CANDIDATES = 30;

/** About a town and its surroundings, as the search counts nearness; `0` lets nearness outweigh how well known a place is. */
const NEAR = { zoom: '14', location_bias_scale: '0' } as const;

const SETTLEMENTS: ReadonlySet<string> = new Set(['city', 'town', 'village', 'hamlet', 'municipality']);

/** Moldova's map names its larger towns *Municipiul Chișinău*, which is not what the city of an address says. */
const TOWN_STATUS = /^(?:Municipiul|Orașul) /u;

/** One result as the search writes it; everything but the country may be missing from the map. */
interface PhotonFeature {
  readonly properties: {
    readonly type: string;
    readonly osm_key: string;
    readonly osm_value: string;
    readonly countrycode: string;
    readonly name?: string;
    readonly street?: string;
    readonly housenumber?: string;
    readonly locality?: string;
    readonly district?: string;
    readonly city?: string;
    readonly county?: string;
    readonly postcode?: string;
  };
  readonly geometry: { readonly coordinates: readonly [number, number] };
}

/**
 * `ADDRESS_SEARCH` over the platform's own Photon (task 292; §12.5.6's task-292 row (1)), the container
 * `infra/compose/geo` builds.
 *
 * **Its failures name the status and never the address**: what a member typed is no log's to keep (NFR-30).
 */
export class PhotonAddressSearch implements AddressSearch {
  constructor(private readonly options: PhotonAddressSearchOptions) {}

  async find({ text, near }: AddressQuery): Promise<readonly AddressCandidate[]> {
    if (this.options.url === null) throw new Error('No address search is configured');
    const query = new URL('/api', this.options.url);
    query.searchParams.set('q', text);
    query.searchParams.set('lang', 'ro');
    query.searchParams.set('limit', String(CANDIDATES));
    for (const layer of LAYERS) query.searchParams.append('layer', layer);
    if (near !== null) {
      query.searchParams.set('lat', String(near.latitude));
      query.searchParams.set('lon', String(near.longitude));
      for (const [name, value] of Object.entries(NEAR)) query.searchParams.set(name, value);
    }
    const response = await fetch(query, { signal: AbortSignal.timeout(this.options.timeoutMs) });
    if (!response.ok) throw new Error(`The address search answered ${response.status}`);
    const { features } = (await response.json()) as { readonly features: readonly PhotonFeature[] };
    return features.flatMap((feature) => candidateOf(feature) ?? []);
  }
}

function candidateOf({ properties, geometry }: PhotonFeature): AddressCandidate | null {
  const kind = kindOf(properties);
  if (kind === null) return null;
  const isHouse = kind === ADDRESS_KIND.HOUSE;
  const isSettlement = kind === ADDRESS_KIND.SETTLEMENT;
  const street = isSettlement ? null : ((isHouse ? properties.street : properties.name) ?? null);
  const settlement = isSettlement ? properties.name : (properties.city ?? properties.district ?? properties.locality);
  const houseNumber = isHouse ? (properties.housenumber ?? null) : null;
  if (settlement === undefined || (street === null && !isSettlement) || (isHouse && houseNumber === null)) return null;
  const [longitude, latitude] = geometry.coordinates;
  return {
    kind,
    street,
    houseNumber,
    settlement: settlement.replace(TOWN_STATUS, ''),
    district: properties.county ?? null,
    postalCode: properties.postcode ?? null,
    countryCode: properties.countrycode,
    point: { latitude, longitude },
  };
}

function kindOf({ type, osm_key: key, osm_value: value }: PhotonFeature['properties']): AddressKind | null {
  if (type === LAYER.HOUSE) return ADDRESS_KIND.HOUSE;
  if (type === LAYER.STREET) return ADDRESS_KIND.STREET;
  return key === PLACE_TAG && SETTLEMENTS.has(value) ? ADDRESS_KIND.SETTLEMENT : null;
}
