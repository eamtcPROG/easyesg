import { describe, expect, it } from 'vitest';
import { mapStyle, readMapPalette, type MapPalette } from './map-style';

const PALETTE: MapPalette = {
  ground: '#f4f6f8',
  green: '#e9f4ee',
  water: '#e4f0fa',
  building: '#d3dae0',
  road: '#ffffff',
  roadEdge: '#d3dae1',
  label: '#3b464f',
};
const EXTENT = { west: 26.6, south: 45.4, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };

const style = (locale = 'ru') =>
  mapStyle({ palette: PALETTE, locale, extent: EXTENT, tileAddress: 'https://app.test/api/v1/map/tiles/{z}/{x}/{y}' });

const colours = (value: unknown): readonly string[] =>
  typeof value === 'string'
    ? /^(#|rgb|hsl)/u.test(value) ? [value] : []
    : typeof value === 'object' && value !== null
      ? Object.values(value).flatMap(colours)
      : [];

/** What the map draws and in which colours (task 292). */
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

  it('is drawn in the palette it was handed and no colour beside it', () => {
    const used = new Set(style().layers.flatMap((layer) => colours(layer.paint)));
    expect(used).toEqual(new Set(Object.values(PALETTE)));
  });

  it('names streets and towns in the reader’s language, and as they are called there where it has no name for them', () => {
    const named = style('ru').layers.flatMap((layer) =>
      layer.type === 'symbol' && layer.id !== 'house-numbers' ? [layer.layout?.['text-field']] : [],
    );
    expect(named.length).toBeGreaterThan(0);
    for (const text of named) expect(text).toEqual(['coalesce', ['get', 'name:ru'], ['get', 'name']]);
  });

  it('is lettered in the page’s own face, its weight told by the first name and its family by the second', () => {
    for (const layer of style().layers) {
      if (layer.type === 'symbol') expect(layer.layout?.['text-font']).toEqual(['Onest Medium', 'Onest']);
    }
  });

  it('writes the numbers of houses once a reader is near enough to choose one', () => {
    const numbers = style().layers.find((layer) => layer.id === 'house-numbers');
    expect(numbers).toMatchObject({ type: 'symbol', minzoom: 16, layout: { 'text-field': ['get', 'addr_housenumber'] } });
  });
});

describe('readMapPalette', () => {
  it('reads the colours as the page’s tokens stand, in whichever scheme it is drawn', () => {
    const held: Record<string, string> = {
      '--map-ground': ' #f4f6f8 ',
      '--map-green': '#e9f4ee',
      '--map-water': '#e4f0fa',
      '--map-building': '#d3dae0',
      '--map-road': '#ffffff',
      '--map-road-edge': '#d3dae1',
      '--map-label': '#3b464f',
    };
    expect(readMapPalette((token) => held[token] ?? '')).toEqual(PALETTE);
  });
});
