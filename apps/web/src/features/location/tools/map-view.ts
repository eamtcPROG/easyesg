import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import { COORDINATES, parseCoordinates } from '@/lib/coordinates';

/**
 * Where a site stands, and what its map opens on (task 292; `design_spec.md` S-07 as amended 22 Dec 2026) — arithmetic,
 * so that what a map shows is decided where a test can see it.
 *
 * **A point is a pair of decimal strings**, as the coordinates field, the api and the record keep one (NFR-58). It
 * becomes numbers only to be drawn, and a place pressed on the map is written back to the sixth decimal once.
 */

/** What the coordinates field says of where the site is. */
export const PLACE = {
  /** Nothing yet: the first press on the map sets the pin. */
  NONE: 'none',
  POINT: 'point',
  /**
   * Something the map cannot stand one pin at — several points, which EFRAG's own help admits, or a pair still being
   * typed. Nothing on the map may write over it.
   */
  UNREADABLE: 'unreadable',
} as const;

export type SitePlace =
  | { readonly kind: typeof PLACE.NONE | typeof PLACE.UNREADABLE }
  | { readonly kind: typeof PLACE.POINT; readonly point: NearbyPoint };

export function placeOf(coordinates: string): SitePlace {
  const parsed = parseCoordinates(coordinates);
  if (parsed.kind === COORDINATES.EMPTY) return { kind: PLACE.NONE };
  if (parsed.kind === COORDINATES.INVALID) return { kind: PLACE.UNREADABLE };
  return { kind: PLACE.POINT, point: { latitude: parsed.latitude, longitude: parsed.longitude } };
}

/** Whether the map file holds this place: it covers one country, and a site may be in another. */
export function isWithin(input: { readonly point: NearbyPoint; readonly extent: MapExtent }): boolean {
  const { extent } = input;
  const latitude = Number(input.point.latitude);
  const longitude = Number(input.point.longitude);
  return latitude >= extent.south && latitude <= extent.north && longitude >= extent.west && longitude <= extent.east;
}

export const MAP_START = {
  /** On the site itself, near enough to see its building. */
  CLOSE: 'close',
  /** On the site's own town, near enough to tell its streets (task 315). */
  TOWN: 'town',
  /** Around another of the company's sites, where this one is likely to be. */
  AROUND: 'around',
  /** The whole country. */
  WHOLE: 'whole',
} as const;

export type MapStart =
  | { readonly kind: typeof MAP_START.WHOLE }
  | {
      readonly kind: typeof MAP_START.CLOSE | typeof MAP_START.TOWN | typeof MAP_START.AROUND;
      readonly longitude: number;
      readonly latitude: number;
    };

/** What an opening map shows: the most exact thing known of where the site is. */
export function startingView(input: {
  readonly point: NearbyPoint | null;
  /** Where the town its address names is, once it is found. */
  readonly town: NearbyPoint | null;
  readonly near: NearbyPoint | null;
  readonly extent: MapExtent;
}): MapStart {
  const { point, town, near, extent } = input;
  if (point !== null) return { kind: MAP_START.CLOSE, ...onMap(point) };
  if (town !== null && isWithin({ point: town, extent })) return { kind: MAP_START.TOWN, ...onMap(town) };
  if (near !== null && isWithin({ point: near, extent })) return { kind: MAP_START.AROUND, ...onMap(near) };
  return { kind: MAP_START.WHOLE };
}

/**
 * How far the map may be moved: the country and twice its size round it, as west, south, east, north. Held to the country
 * itself, a map wider than it is tall would have to stand nearer than the whole of it.
 */
export function roamingBounds(extent: MapExtent): [number, number, number, number] {
  const width = 2 * (extent.east - extent.west);
  const height = 2 * (extent.north - extent.south);
  return [extent.west - width, extent.south - height, extent.east + width, extent.north + height];
}

/** A point as the map library takes one. */
export const onMap = (point: NearbyPoint): { readonly longitude: number; readonly latitude: number } => ({
  longitude: Number(point.longitude),
  latitude: Number(point.latitude),
});

/** Whether two are one place, however each is written: the record pads a point to six decimals and the field does not. */
export const samePoint = (one: NearbyPoint, other: NearbyPoint): boolean =>
  Number(one.latitude) === Number(other.latitude) && Number(one.longitude) === Number(other.longitude);

/** Six decimal places, about ten centimetres: what the api keeps. */
const SCALE = 1_000_000;

/** A place on the map as the field keeps one. */
export const pointFromMap = (place: { readonly lng: number; readonly lat: number }): NearbyPoint => ({
  latitude: degrees(place.lat),
  longitude: degrees(place.lng),
});

/**
 * Degrees to the sixth place, written digit by digit: `String` turns a small number into an exponent, and the api reads
 * decimals alone.
 */
function degrees(value: number): string {
  const scaled = Math.round(value * SCALE);
  const digits = String(Math.abs(scaled)).padStart(7, '0');
  return `${scaled < 0 ? '-' : ''}${digits.slice(0, -6)}.${digits.slice(-6)}`;
}

/**
 * Where another of the report's sites is: the closest answered one before this, else the closest after — a list of sites
 * is usually entered place by place. The search puts what is near it first, and an empty map opens around it.
 */
export function nearestOtherPoint(input: {
  readonly points: readonly (NearbyPoint | null)[];
  readonly position: number;
}): NearbyPoint | null {
  const before = input.points.slice(0, input.position).findLast((point) => point !== null);
  return before ?? input.points.slice(input.position + 1).find((point) => point !== null) ?? null;
}
