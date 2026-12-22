import type { MapExtent } from '@easyesg/contracts';
import { PLACE, isWithin, type SitePlace } from './map-view';

/**
 * Whether a site has a map to stand a pin on, and what is said where it has none (task 292; `design_spec.md` S-07 as
 * amended 22 Dec 2026). One answer for the whole card: the map's own place, the search's *put the pin on the map
 * yourself* and the coordinates' *set by the pin* are all wrong where it is not `drawn`.
 */
export const SITE_MAP = {
  /** What the map covers is still being read. */
  READING: 'reading',
  DRAWN: 'drawn',
  /** The site is in a country the map does not cover. */
  OUTSIDE: 'outside',
  /** The coordinates name no single place. */
  UNREADABLE: 'unreadable',
  UNREACHABLE: 'unreachable',
  /** This browser cannot draw one. */
  UNDRAWABLE: 'undrawable',
} as const;

export type SiteMapStanding = (typeof SITE_MAP)[keyof typeof SITE_MAP];

/** What the drawing met, once it was tried. */
export const MAP_FAULT = { UNREACHABLE: SITE_MAP.UNREACHABLE, UNDRAWABLE: SITE_MAP.UNDRAWABLE } as const;

export type MapFault = (typeof MAP_FAULT)[keyof typeof MAP_FAULT];

/** The country the map file is of, as the standard's list names it — `infra/compose/geo` cuts the file to it. */
const MAPPED_COUNTRY = 'country:MD';

/**
 * **Where the site is comes before what the map met**: a site in Romania is told the map does not cover it, whether or
 * not the map is there to be drawn. And its coordinates come before its country, being the more exact of the two.
 */
export function siteMapStanding(input: {
  readonly place: SitePlace;
  /** The country answered, or `''`. */
  readonly country: string;
  /** What the map covers, or `null` until it is read and where it could not be. */
  readonly extent: MapExtent | null;
  readonly failed: boolean;
  readonly fault: MapFault | null;
}): SiteMapStanding {
  const { place, country, extent, failed, fault } = input;
  if (place.kind === PLACE.UNREADABLE) return SITE_MAP.UNREADABLE;
  if (place.kind === PLACE.NONE && country !== '' && country !== MAPPED_COUNTRY) return SITE_MAP.OUTSIDE;
  if (place.kind === PLACE.POINT && extent !== null && !isWithin({ point: place.point, extent })) return SITE_MAP.OUTSIDE;
  if (fault !== null) return fault;
  if (extent !== null) return SITE_MAP.DRAWN;
  return failed ? SITE_MAP.UNREACHABLE : SITE_MAP.READING;
}
