import { describe, expect, it } from 'vitest';
import {
  MAP_START,
  PLACE,
  isWithin,
  nearestOtherPoint,
  placeOf,
  pointFromMap,
  roamingBounds,
  samePoint,
  startingView,
} from './map-view';

/** Moldova, as `GET /map` answers it. */
const EXTENT = { west: 26.6, south: 45.44, east: 30.2, north: 48.52, minZoom: 0, maxZoom: 15 };
const BALTI = { latitude: '47.7612', longitude: '27.9289' };
const BUCHAREST = { latitude: '44.4268', longitude: '26.1025' };

/** Where a site stands and what its map opens on (task 292). */
describe('placeOf', () => {
  it('reads the coordinates field: nothing, one point, or something the map cannot stand a pin at', () => {
    expect(placeOf('')).toEqual({ kind: PLACE.NONE });
    expect(placeOf('47.7612,27.9289')).toEqual({ kind: PLACE.POINT, point: BALTI });
    // EFRAG's own help admits several points in one field. A pin moved over them would write one in place of them all.
    expect(placeOf('47.0105,28.8638 47.0120,28.8650')).toEqual({ kind: PLACE.UNREADABLE });
  });
});

describe('isWithin', () => {
  it('holds a place in the country and not one beyond it', () => {
    expect(isWithin({ point: BALTI, extent: EXTENT })).toBe(true);
    expect(isWithin({ point: BUCHAREST, extent: EXTENT })).toBe(false);
  });
});

describe('startingView', () => {
  it('opens close on the site where it has a point', () => {
    expect(startingView({ point: BALTI, town: null, near: null, extent: EXTENT })).toEqual({
      kind: MAP_START.CLOSE,
      longitude: 27.9289,
      latitude: 47.7612,
    });
  });

  it('opens on the site’s town where only that is known, before another site’s surroundings', () => {
    expect(startingView({ point: null, town: BALTI, near: { latitude: '47', longitude: '28.8' }, extent: EXTENT })).toEqual({
      kind: MAP_START.TOWN,
      longitude: 27.9289,
      latitude: 47.7612,
    });
  });

  it('opens around another site where this one has none, and where its town is abroad', () => {
    expect(startingView({ point: null, town: null, near: BALTI, extent: EXTENT })).toMatchObject({ kind: MAP_START.AROUND });
    expect(startingView({ point: null, town: BUCHAREST, near: BALTI, extent: EXTENT })).toMatchObject({ kind: MAP_START.AROUND });
  });

  it('opens on the country with nothing to go by, and where the other site is abroad', () => {
    expect(startingView({ point: null, town: null, near: null, extent: EXTENT })).toEqual({ kind: MAP_START.WHOLE });
    expect(startingView({ point: null, town: null, near: BUCHAREST, extent: EXTENT })).toEqual({ kind: MAP_START.WHOLE });
  });
});

describe('samePoint', () => {
  it('compares the places and not how they are written', () => {
    expect(samePoint(BALTI, { latitude: '47.761200', longitude: '27.928900' })).toBe(true);
    expect(samePoint(BALTI, { latitude: '47.761201', longitude: '27.928900' })).toBe(false);
  });
});

describe('pointFromMap', () => {
  it('is the pressed place in degrees to the sixth, as strings', () => {
    expect(pointFromMap({ lng: 27.92890049, lat: 47.7612 })).toEqual({ latitude: '47.761200', longitude: '27.928900' });
  });

  it('never writes an exponent for a place beside the meridian', () => {
    expect(pointFromMap({ lng: 0.0000001, lat: -0.0000001 })).toEqual({ latitude: '0.000000', longitude: '0.000000' });
  });
});

describe('nearestOtherPoint', () => {
  const at = (longitude: string) => ({ latitude: '47.0', longitude });

  it('is the closest answered site before this one, else the closest after it', () => {
    expect(nearestOtherPoint({ points: [at('1'), at('2'), null, at('4')], position: 2 })).toEqual(at('2'));
    expect(nearestOtherPoint({ points: [null, null, at('3')], position: 0 })).toEqual(at('3'));
  });

  it('never answers the site itself', () => {
    expect(nearestOtherPoint({ points: [at('1')], position: 0 })).toBeNull();
  });
});

describe('roamingBounds', () => {
  it('leaves room round the country, so all of it fits a wide and short box', () => {
    expect(roamingBounds({ west: 26, south: 45, east: 30, north: 48, minZoom: 0, maxZoom: 15 })).toEqual([18, 39, 38, 54]);
  });
});
