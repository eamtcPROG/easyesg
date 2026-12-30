import {
  DISCLOSURE_STATE,
  type AddressMatch,
  type DisclosureField,
  type DisclosureValueWrite,
  type NearbyPoint,
} from '@easyesg/contracts';
import { sameTown, streetLine } from '@/features/location/tools/address-words';
import { PLACE, placeOf } from '@/features/location/tools/map-view';
import { formatCoordinates } from '@/lib/coordinates';
import type { SiteFields } from './site-fields';
import { storedDraftOf, writeFor } from './values';

/**
 * What a chosen address and a moved pin write into a site (task 292; `design_spec.md` S-07 as amended 22 Dec 2026).
 *
 * **Ordinary answers through the one queue**: each is the write its own control would have sent, so a match waits
 * offline, is refused, and is recorded in the change trail exactly as five typed fields would be. And only what differs
 * is written, or choosing the address a site already has would put five changes in its history that changed nothing.
 */

/** How the taxonomy names a country's member: the ISO code behind this. */
const COUNTRY_MEMBER = 'country:';

/** The ISO code of an answered country, or `''` — what the map and the search know a country by. */
export const countryCodeOf = (member: string): string => member.replace(COUNTRY_MEMBER, '');

/** The write that makes the field say `value`, or none where it says it. A declared gap is answered by one. */
function writesTo(field: DisclosureField, value: string): readonly DisclosureValueWrite[] {
  const declared = field.state === DISCLOSURE_STATE.NOT_AVAILABLE;
  if (!declared && storedDraftOf(field) === value) return [];
  return [writeFor(field, value === '' ? null : value)];
}

const offers = (field: DisclosureField, value: string): boolean =>
  field.options?.some((option) => option.value === value) ?? false;

/**
 * The five fields from a match.
 *
 * - **A town chosen by itself leaves the address as it was**: the reader named where the place is, not that it has no
 *   street.
 * - **A match with no postal code empties one that belonged to another town**, and leaves it where the town is the same,
 *   since the map simply does not know it.
 * - **A country the standard does not offer is not written**: the field takes a member of its list.
 */
export function writesForMatch(input: {
  readonly site: SiteFields;
  readonly match: AddressMatch;
}): readonly DisclosureValueWrite[] {
  const { site, match } = input;
  const street = streetLine(match);
  const movedTown = !sameTown({ held: storedDraftOf(site.city), found: match.settlement });
  const country = `${COUNTRY_MEMBER}${match.countryCode}`;
  return [
    ...(street === null ? [] : writesTo(site.address, street)),
    ...(match.postalCode !== null ? writesTo(site.postalCode, match.postalCode) : emptied(site.postalCode, movedTown)),
    ...writesTo(site.city, match.settlement),
    ...(offers(site.country, country) ? writesTo(site.country, country) : []),
    ...writesForPoint({ site, point: match }),
  ];
}

/**
 * The coordinates from where the pin was put, and nothing else: a place on the map names no street.
 *
 * **The places are compared, not their spelling**: the company's record keeps a point padded to six decimals, and a pin
 * put back where it stood would otherwise be a change that changed nothing.
 */
export function writesForPoint(input: {
  readonly site: Pick<SiteFields, 'coordinates'>;
  readonly point: NearbyPoint;
}): readonly DisclosureValueWrite[] {
  const { coordinates } = input.site;
  const text = formatCoordinates(input.point);
  const held = placeOf(storedDraftOf(coordinates));
  const stands = held.kind === PLACE.POINT && formatCoordinates(held.point) === text;
  return stands && coordinates.state !== DISCLOSURE_STATE.NOT_AVAILABLE ? [] : writesTo(coordinates, text);
}

const emptied = (field: DisclosureField, wrong: boolean): readonly DisclosureValueWrite[] =>
  wrong && storedDraftOf(field) !== '' ? writesTo(field, '') : [];

