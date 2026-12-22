import type { MapExtent } from '@easyesg/contracts';
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';

/**
 * **What the site map draws** (task 292; `design_spec.md` S-07 as amended 22 Dec 2026) — a quiet ground on which a
 * reader finds one building: streets and their names, buildings and their numbers, water, parks, towns. Shops and stops
 * are in the tiles and left out, being what a reader would have to read past.
 *
 * **Every colour is a token** (`tokens.css`'s `--map-*`), handed over as a value because the library draws on a canvas
 * and reads no stylesheet. The map is given a new style when the scheme changes.
 *
 * **Nothing comes from anywhere but the platform**: the tiles are the api's, letters are drawn from the page's own font,
 * and there is no sprite. The layers' names are the file's — Protomaps' basemap, version 4.
 */
export interface MapPalette {
  readonly ground: string;
  readonly green: string;
  readonly water: string;
  readonly building: string;
  readonly road: string;
  readonly roadEdge: string;
  readonly label: string;
}

const TOKEN: Record<keyof MapPalette, string> = {
  ground: '--map-ground',
  green: '--map-green',
  water: '--map-water',
  building: '--map-building',
  road: '--map-road',
  roadEdge: '--map-road-edge',
  label: '--map-label',
};

/** The colours as they stand where `read` looks — a computed style's `getPropertyValue`. */
export function readMapPalette(read: (token: string) => string): MapPalette {
  const colour = (name: keyof MapPalette) => read(TOKEN[name]).trim();
  return {
    ground: colour('ground'),
    green: colour('green'),
    water: colour('water'),
    building: colour('building'),
    road: colour('road'),
    roadEdge: colour('roadEdge'),
    label: colour('label'),
  };
}

const SOURCE = 'map';
/** Whether a thing on the map is an area or a line, which one layer of the file holds both of. */
const SHAPE: ExpressionSpecification = ['geometry-type'];
/**
 * `globals.css`'s own face, already on the page. **Two names, for how the library reads them**: the weight is told from
 * the first name's words, and the list is then handed to the browser as families, where only the second is one.
 */
const LETTERS = ['Onest Medium', 'Onest'];

/** Greenery a reader steers by, among the uses of land the file names. */
const GREEN = ['park', 'forest', 'wood', 'grass', 'meadow', 'garden', 'nature_reserve', 'recreation_ground', 'cemetery', 'golf_course', 'pitch'];

/** A street's width by how near the reader is, at the widths a town map keeps between its main roads and its lanes. */
const width = (at: { readonly far: number; readonly near: number; readonly closest: number }): ExpressionSpecification => [
  'interpolate',
  ['exponential', 1.6],
  ['zoom'],
  11,
  at.far,
  16,
  at.near,
  18,
  at.closest,
];

/** The three kinds of street drawn, narrowest first, so a main road lies over the lanes that meet it. */
const STREETS = [
  { id: 'lanes', kinds: ['path', 'other'], from: 14, body: { far: 0.4, near: 3, closest: 8 }, edge: { far: 0.8, near: 5, closest: 10 } },
  { id: 'streets', kinds: ['minor_road'], from: 12, body: { far: 0.6, near: 8, closest: 20 }, edge: { far: 1.4, near: 10, closest: 22 } },
  { id: 'main-roads', kinds: ['major_road', 'highway'], from: 6, body: { far: 1.6, near: 12, closest: 28 }, edge: { far: 2.6, near: 14, closest: 30 } },
] as const;

export function mapStyle(input: {
  readonly palette: MapPalette;
  readonly locale: string;
  readonly extent: MapExtent;
  readonly tileAddress: string;
}): StyleSpecification {
  const { palette, extent } = input;
  /** In the reader's language, else as the place is called there. */
  const name: ExpressionSpecification = ['coalesce', ['get', `name:${input.locale}`], ['get', 'name']];
  const written = { 'text-color': palette.label, 'text-halo-color': palette.ground, 'text-halo-width': 1.5 };
  const drawn = { source: SOURCE, layout: { 'line-cap': 'round', 'line-join': 'round' } } as const;

  const layers: LayerSpecification[] = [
    { id: 'ground', type: 'background', paint: { 'background-color': palette.ground } },
    {
      id: 'green',
      type: 'fill',
      source: SOURCE,
      'source-layer': 'landuse',
      filter: ['in', ['get', 'kind'], ['literal', GREEN]],
      paint: { 'fill-color': palette.green },
    },
    {
      id: 'water',
      type: 'fill',
      source: SOURCE,
      'source-layer': 'water',
      filter: ['==', SHAPE, 'Polygon'],
      paint: { 'fill-color': palette.water },
    },
    {
      id: 'rivers',
      type: 'line',
      ...drawn,
      'source-layer': 'water',
      filter: ['==', SHAPE, 'LineString'],
      paint: { 'line-color': palette.water, 'line-width': 2 },
    },
    {
      id: 'buildings',
      type: 'fill',
      source: SOURCE,
      'source-layer': 'buildings',
      filter: ['==', SHAPE, 'Polygon'],
      paint: { 'fill-color': palette.building, 'fill-opacity': 0.55 },
    },
    ...STREETS.map(
      (street): LayerSpecification => ({
        id: `${street.id}-edge`,
        type: 'line',
        ...drawn,
        'source-layer': 'roads',
        minzoom: street.from,
        filter: ['in', ['get', 'kind'], ['literal', [...street.kinds]]],
        paint: { 'line-color': palette.roadEdge, 'line-width': width(street.edge) },
      }),
    ),
    ...STREETS.map(
      (street): LayerSpecification => ({
        id: street.id,
        type: 'line',
        ...drawn,
        'source-layer': 'roads',
        minzoom: street.from,
        filter: ['in', ['get', 'kind'], ['literal', [...street.kinds]]],
        paint: { 'line-color': palette.road, 'line-width': width(street.body) },
      }),
    ),
    {
      id: 'railways',
      type: 'line',
      ...drawn,
      'source-layer': 'roads',
      minzoom: 12,
      filter: ['==', ['get', 'kind'], 'rail'],
      paint: { 'line-color': palette.roadEdge, 'line-width': 1.5 },
    },
    {
      id: 'borders',
      type: 'line',
      ...drawn,
      'source-layer': 'boundaries',
      filter: ['==', ['get', 'kind'], 'country'],
      paint: { 'line-color': palette.label, 'line-width': 1, 'line-opacity': 0.5 },
    },
    {
      id: 'house-numbers',
      type: 'symbol',
      source: SOURCE,
      'source-layer': 'buildings',
      minzoom: 16,
      filter: ['==', ['get', 'kind'], 'address'],
      layout: { 'text-field': ['get', 'addr_housenumber'], 'text-font': LETTERS, 'text-size': 10 },
      paint: written,
    },
    {
      id: 'street-names',
      type: 'symbol',
      source: SOURCE,
      'source-layer': 'roads',
      minzoom: 13,
      layout: {
        'symbol-placement': 'line',
        'text-field': name,
        'text-font': LETTERS,
        'text-size': 11,
      },
      paint: written,
    },
    {
      id: 'towns',
      type: 'symbol',
      source: SOURCE,
      'source-layer': 'places',
      filter: ['==', ['get', 'kind'], 'locality'],
      layout: {
        'text-field': name,
        'text-font': LETTERS,
        'text-size': ['interpolate', ['linear'], ['zoom'], 6, 10, 12, 14],
        // The larger town keeps its name where two would touch.
        'symbol-sort-key': ['-', 0, ['coalesce', ['get', 'population_rank'], 0]],
      },
      paint: written,
    },
  ];

  return {
    version: 8,
    sources: {
      [SOURCE]: {
        type: 'vector',
        tiles: [input.tileAddress],
        bounds: [extent.west, extent.south, extent.east, extent.north],
        minzoom: extent.minZoom,
        maxzoom: extent.maxZoom,
      },
    },
    layers,
  };
}
