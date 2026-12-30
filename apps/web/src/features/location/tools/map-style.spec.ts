import { describe, expect, it } from 'vitest';
import { mapStyle, readMapPalette, type MapPalette } from './map-style';

/** A colour per part, each its own, so a part drawn in another's is seen. */
const PALETTE: MapPalette = {
  ground: '#000001',
  built: '#000002',
  green: '#000003',
  water: '#000004',
  building: '#000005',
  buildingEdge: '#000006',
  road: '#000007',
  roadEdge: '#000008',
  mainRoad: '#000009',
  mainRoadEdge: '#00000a',
  railway: '#00000b',
  halo: '#00000c',
  label: '#00000d',
  place: '#00000e',
  town: '#00000f',
};
const EXTENT = { west: 26.6, south: 45.4, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };

const style = (locale = 'ru') =>
  mapStyle({ palette: PALETTE, locale, extent: EXTENT, tileAddress: 'https://app.test/api/v1/map/tiles/{z}/{x}/{y}' });

const layer = (id: string) => {
  const found = style().layers.find((candidate) => candidate.id === id);
  if (found === undefined) throw new Error(`no layer ${id}`);
  return found;
};

const colours = (value: unknown): readonly string[] =>
  typeof value === 'string'
    ? /^(#|rgb|hsl)/u.test(value) ? [value] : []
    : typeof value === 'object' && value !== null
      ? Object.values(value).flatMap(colours)
      : [];

/** What the map draws and in which colours (tasks 292, 315). */
describe('mapStyle', () => {
  it('asks the platform for its tiles, only inside the box and the zooms the file holds', () => {
    expect(Object.values(style().sources)).toEqual([
      {
        type: 'vector',
        tiles: ['https://app.test/api/v1/map/tiles/{z}/{x}/{y}'],
        bounds: [26.6, 45.4, 30.2, 48.5],
        minzoom: 0,
        maxzoom: 15,
      },
    ]);
  });

  it('fetches nothing else: no sprite, no glyphs, no address of its own', () => {
    expect(style().sprite).toBeUndefined();
    expect(style().glyphs).toBeUndefined();
  });

  it('is drawn in every colour of the palette it was handed and none beside it', () => {
    const used = new Set(style().layers.flatMap((drawn) => colours(drawn.paint)));
    expect(used).toEqual(new Set(Object.values(PALETTE)));
  });

  it('tells a main road from a street by its colour, and lays it over the streets that meet it', () => {
    expect(layer('main-roads').paint).toMatchObject({ 'line-color': PALETTE.mainRoad });
    expect(layer('streets').paint).toMatchObject({ 'line-color': PALETTE.road });
    const order = style().layers.map(({ id }) => id);
    expect(order.indexOf('main-roads')).toBeGreaterThan(order.indexOf('streets'));
    expect(order.indexOf('streets')).toBeGreaterThan(order.indexOf('main-roads-edge'));
  });

  it('names the places a person steers by, and no shop or stop', () => {
    const kinds = JSON.stringify(layer('places'));
    for (const kind of ['school', 'park', 'hospital', 'place_of_worship', 'townhall', 'station']) {
      expect(kinds).toContain(`"${kind}"`);
    }
    for (const kind of ['supermarket', 'convenience', 'bus_stop', 'restaurant', 'atm']) expect(kinds).not.toContain(kind);
  });

  it('names everything in the reader’s language, and as it is called there where it has no name for it', () => {
    const named = style('ru').layers.flatMap((drawn) =>
      drawn.type === 'symbol' && drawn.id !== 'house-numbers' ? [drawn.layout?.['text-field']] : [],
    );
    expect(named).toHaveLength(3);
    for (const text of named) expect(text).toEqual(['coalesce', ['get', 'name:ru'], ['get', 'name']]);
  });

  it('is lettered in the page’s own face, its weight told by the first name and its family by the second', () => {
    for (const drawn of style().layers) {
      if (drawn.type !== 'symbol') continue;
      expect(drawn.layout?.['text-font']).toEqual([drawn.id === 'towns' ? 'Onest SemiBold' : 'Onest Medium', 'Onest']);
      expect(drawn.paint?.['text-halo-color']).toBe(PALETTE.halo);
    }
  });

  it('writes the numbers of houses once a reader is near enough to choose one', () => {
    expect(layer('house-numbers')).toMatchObject({
      type: 'symbol',
      minzoom: 16,
      layout: { 'text-field': ['get', 'addr_housenumber'] },
    });
  });
});

describe('readMapPalette', () => {
  it('reads the colours as the page’s tokens stand, in whichever scheme it is drawn', () => {
    const held: Record<string, string> = {
      '--map-ground': ` ${PALETTE.ground} `,
      '--map-built': PALETTE.built,
      '--map-green': PALETTE.green,
      '--map-water': PALETTE.water,
      '--map-building': PALETTE.building,
      '--map-building-edge': PALETTE.buildingEdge,
      '--map-road': PALETTE.road,
      '--map-road-edge': PALETTE.roadEdge,
      '--map-main-road': PALETTE.mainRoad,
      '--map-main-road-edge': PALETTE.mainRoadEdge,
      '--map-railway': PALETTE.railway,
      '--map-halo': PALETTE.halo,
      '--map-label': PALETTE.label,
      '--map-place': PALETTE.place,
      '--map-town': PALETTE.town,
    };
    expect(readMapPalette((token) => held[token] ?? '')).toEqual(PALETTE);
  });
});
