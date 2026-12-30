import {
  DISCLOSURE_STATE,
  type AddressMatch,
  type DisclosureField,
  type DisclosureValueWrite,
  type NearbyPoint,
} from '@easyesg/contracts';
import { addressParts } from '@/features/location/tools/address-parts';
import { PLACE, placeOf } from '@/features/location/tools/map-view';
import { formatCoordinates } from '@/lib/coordinates';
import { COUNTRY_MEMBER } from './country-member';
import type { SiteFields } from './site-fields';
import { storedDraftOf, writeFor } from './values';

/**
 * What a chosen address and a moved pin write into a site (task 292; `design_spec.md` S-07 as amended 22 Dec 2026).
 *
 * **Ordinary answers through the one queue**: each is the write its own control would have sent, so a match waits
 * offline, is refused, and is recorded in the change trail exactly as five typed fields would be. And only what differs
 * is written, or choosing the address a site already has would put five changes in its history that changed nothing.
 */

/** The write that makes the field say `value`, or none where it says it. A declared gap is answered by one. */
function writesTo(field: DisclosureField, value: string): readonly DisclosureValueWrite[] {
  const declared = field.state === DISCLOSURE_STATE.NOT_AVAILABLE;
  if (!declared && storedDraftOf(field) === value) return [];
  return [writeFor(field, value === '' ? null : value)];
}

const offers = (field: DisclosureField, value: string): boolean =>
  field.options?.some((option) => option.value === value) ?? false;

/**
 * The five fields from a match, by the one rule of what an address says (`location/tools/address-parts.ts`). **A country
 * the standard does not offer is not written**: the field takes a member of its list.
 */
export function writesForMatch(input: {
  readonly site: SiteFields;
  readonly match: AddressMatch;
}): readonly DisclosureValueWrite[] {
  const { site, match } = input;
  const { street, town, postalCode } = addressParts({ match, heldTown: storedDraftOf(site.city) });
  const country = `${COUNTRY_MEMBER}${match.countryCode}`;
  return [
    ...(street === null ? [] : writesTo(site.address, street)),
    ...writesForPostalCode({ field: site.postalCode, postalCode }),
    ...writesTo(site.city, town),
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

/** Emptied only where it holds something: a code declared not available says that of the new town too, until told otherwise. */
const writesForPostalCode = (input: {
  readonly field: DisclosureField;
  readonly postalCode: string | null;
}): readonly DisclosureValueWrite[] => {
  const { field, postalCode } = input;
  return postalCode === null || (postalCode === '' && storedDraftOf(field) === '') ? [] : writesTo(field, postalCode);
};

