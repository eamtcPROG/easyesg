import type { MapExtent } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { PLACE, type SitePlace } from './map-view';
import { MAP_FAULT, SITE_MAP, siteMapStanding } from './site-standing';

const MOLDOVA: MapExtent = { west: 26.6, south: 45.4, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };
const at = (latitude: string, longitude: string): SitePlace => ({ kind: PLACE.POINT, point: { latitude, longitude } });
const NOWHERE: SitePlace = { kind: PLACE.NONE };
const BALTI = at('47.761200', '27.928900');
const PARIS = at('48.856600', '2.352200');

const standing = (over: Partial<Parameters<typeof siteMapStanding>[0]>) =>
  siteMapStanding({ place: NOWHERE, country: '', extent: MOLDOVA, failed: false, fault: null, ...over });

/** Whether a site has a map, and what is said where it has none (task 292). */
describe('siteMapStanding', () => {
  it('draws the map for a site in the country, and for one nobody has placed yet', () => {
    expect(standing({ place: BALTI, country: 'country:MD' })).toBe(SITE_MAP.DRAWN);
    expect(standing({})).toBe(SITE_MAP.DRAWN);
    expect(standing({ country: 'country:MD' })).toBe(SITE_MAP.DRAWN);
  });

  it('has none for a site elsewhere, by its coordinates or by its country', () => {
    expect(standing({ place: PARIS })).toBe(SITE_MAP.OUTSIDE);
    expect(standing({ country: 'country:RO' })).toBe(SITE_MAP.OUTSIDE);
  });

  it('believes the coordinates over the country, being the more exact answer', () => {
    expect(standing({ place: BALTI, country: 'country:RO' })).toBe(SITE_MAP.DRAWN);
  });

  it('never stands a pin at coordinates that name no single place', () => {
    expect(standing({ place: { kind: PLACE.UNREADABLE } })).toBe(SITE_MAP.UNREADABLE);
  });

  it('waits for what the map covers, and says when it could not be read', () => {
    expect(standing({ extent: null })).toBe(SITE_MAP.READING);
    expect(standing({ extent: null, failed: true })).toBe(SITE_MAP.UNREACHABLE);
  });

  it('says what the drawing itself met', () => {
    expect(standing({ fault: MAP_FAULT.UNREACHABLE })).toBe(SITE_MAP.UNREACHABLE);
    expect(standing({ fault: MAP_FAULT.UNDRAWABLE })).toBe(SITE_MAP.UNDRAWABLE);
  });

  it('says nothing of a map that failed to a site the map would not show', () => {
    expect(standing({ country: 'country:RO', extent: null, failed: true })).toBe(SITE_MAP.OUTSIDE);
    expect(standing({ place: PARIS, fault: MAP_FAULT.UNREACHABLE })).toBe(SITE_MAP.OUTSIDE);
  });
});
