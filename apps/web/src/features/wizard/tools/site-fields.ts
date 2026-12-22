import type { DisclosureField } from '@easyesg/contracts';
import { TYPED_AXIS } from './typed-axis';

/** What B1 asks of one site: the standard's five elements on the site axis. */
export const SITE_ELEMENT = {
  ADDRESS: 'AddressOfSite',
  POSTAL_CODE: 'PostalCodeOfSite',
  CITY: 'CityOfSite',
  COUNTRY: 'CountryOfSite',
  COORDINATES: 'GPSLocationOfSite',
} as const;

/** One site's questions, named for what each asks. */
export interface SiteFields {
  readonly address: DisclosureField;
  readonly postalCode: DisclosureField;
  readonly city: DisclosureField;
  readonly country: DisclosureField;
  readonly coordinates: DisclosureField;
}

/**
 * The five questions of a site's row, or `null` where the row is anything else (task 292; `design_spec.md` S-07 as
 * amended 22 Dec 2026) — which is what decides between the site's card and the row as every other group is drawn.
 *
 * **All five and nothing beside them.** The card places each by name, so a sixth element a later taxonomy adds to the
 * axis would be asked nowhere, and a missing one would leave a hole: either way the row falls back to the drawing that
 * asks whatever is served. A question that does not apply falls back too, since what stands for it there is the notice
 * of its kept answer.
 */
export function siteFieldsOf(input: {
  readonly axis: string;
  readonly fields: readonly DisclosureField[];
}): SiteFields | null {
  if (input.axis !== TYPED_AXIS.SITE || input.fields.length !== Object.keys(SITE_ELEMENT).length) return null;
  const asked = new Map(input.fields.filter((field) => field.applicable).map((field) => [field.elementKey, field]));
  const address = asked.get(SITE_ELEMENT.ADDRESS);
  const postalCode = asked.get(SITE_ELEMENT.POSTAL_CODE);
  const city = asked.get(SITE_ELEMENT.CITY);
  const country = asked.get(SITE_ELEMENT.COUNTRY);
  const coordinates = asked.get(SITE_ELEMENT.COORDINATES);
  if (!address || !postalCode || !city || !country || !coordinates) return null;
  return { address, postalCode, city, country, coordinates };
}

/** The five in the order the card draws them. */
export const siteFieldList = (site: SiteFields): readonly DisclosureField[] => [
  site.address,
  site.postalCode,
  site.city,
  site.country,
  site.coordinates,
];
