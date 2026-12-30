import type { AddressMatch, NearbyPoint } from '@easyesg/contracts';
import { addressParts } from '@/features/location/tools/address-parts';
import { PLACE, nearestOtherPoint, placeOf, type SitePlace } from '@/features/location/tools/map-view';
import { formatCoordinates } from '@/lib/coordinates';
import type { CountryOption } from './countries';
import type { EntityFields, SiteFields } from './entity-fields';

/**
 * What a chosen address fills on the company's record (task 316; `design_spec.md` S-13 as amended 30 Dec 2026). **A chosen
 * address is typing done for the reader**: it lands in the fields the save already sends, so there is nothing of its own
 * to keep, to refuse or to send, and *Discard* takes it back with everything else.
 */

/** A site's fields a place on the map or an address can fill: all of them but its name. */
export const PLACED_FIELDS = ['addressLine1', 'locality', 'postalCode', 'countryCode', 'coordinates'] as const;

export type PlacedFields = Pick<SiteFields, (typeof PLACED_FIELDS)[number]>;

/** The site's fields as the match makes them. **A country the record does not offer is left as it was**: its field is a list. */
export function siteFromMatch(input: {
  readonly site: PlacedFields;
  readonly match: AddressMatch;
  readonly countries: readonly CountryOption[];
}): PlacedFields {
  const { site, match, countries } = input;
  const { street, town, postalCode } = addressParts({ match, heldTown: site.locality });
  const offered = countries.some(({ value }) => value === match.countryCode);
  return {
    addressLine1: street ?? site.addressLine1,
    locality: town,
    postalCode: postalCode ?? site.postalCode,
    countryCode: offered ? match.countryCode : site.countryCode,
    coordinates: formatCoordinates(match),
  };
}

/** The registered address's fields an address can fill. The second line, a block or an office, is not one: no map knows it. */
export const REGISTERED_FIELDS = ['registeredAddressLine1', 'registeredLocality', 'registeredPostalCode'] as const;

export type RegisteredFields = Pick<EntityFields, (typeof REGISTERED_FIELDS)[number]>;

export function registeredFromMatch(input: {
  readonly held: RegisteredFields;
  readonly match: AddressMatch;
}): RegisteredFields {
  const { held, match } = input;
  const { street, town, postalCode } = addressParts({ match, heldTown: held.registeredLocality });
  return {
    registeredAddressLine1: street ?? held.registeredAddressLine1,
    registeredLocality: town,
    registeredPostalCode: postalCode ?? held.registeredPostalCode,
  };
}

/**
 * Where a site's coordinates put it. **Text that is no pair is no place yet**, rather than one the map cannot show, as it
 * is in a report: here the field refuses it, and says so itself, and a press on the map is a way to put it right.
 */
export function placeOnRecord(coordinates: string): SitePlace {
  const place = placeOf(coordinates);
  return place.kind === PLACE.UNREADABLE ? { kind: PLACE.NONE } : place;
}

/**
 * Where to look first for the site at `index`: where it is, else the nearest of the company's others in the list. A site
 * the reader has removed is no longer one of them.
 */
export function placeNear(input: {
  readonly sites: readonly Pick<SiteFields, 'coordinates' | 'removed'>[];
  readonly index: number;
}): NearbyPoint | null {
  const points = input.sites.map(({ coordinates, removed }) => {
    const place = placeOf(coordinates);
    return !removed && place.kind === PLACE.POINT ? place.point : null;
  });
  return points[input.index] ?? nearestOtherPoint({ points, position: input.index });
}
