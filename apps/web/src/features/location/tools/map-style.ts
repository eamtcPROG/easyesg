import type { MapExtent } from '@easyesg/contracts';
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';

/**
 * **What the site map draws** (tasks 292, 315; `design_spec.md` S-07 as amended 30 Dec 2026) — enough for a person to find
 * their way to one building: main roads told from streets, water, parks and built-up ground, railways, the places people
 * steer by, and buildings with their numbers. Shops and stops are in the tiles and left out, being what a reader would
 * have to read past.
 *
 * **Every colour is a token** (`tokens.css`'s `--map-*`), handed over as a value because the library draws on a canvas
 * and reads no stylesheet. The map is given a new style when the scheme changes.
 *
 * **Nothing comes from anywhere but the platform**: the tiles are the api's, letters are drawn from the page's own font,
 * and there is no sprite. The layers' names are the file's — Protomaps' basemap, version 4.
 */
const TOKEN = {
  ground: '--map-ground',
  built: '--map-built',
  green: '--map-green',
  water: '--map-water',
  building: '--map-building',
  buildingEdge: '--map-building-edge',
  road: '--map-road',
  roadEdge: '--map-road-edge',
  mainRoad: '--map-main-road',
  mainRoadEdge: '--map-main-road-edge',
  railway: '--map-railway',
  /** Beneath every name, so it is read whatever it lies over. */
  halo: '--map-halo',
  label: '--map-label',
  place: '--map-place',
  town: '--map-town',
} as const;

export type MapPalette = { readonly [Part in keyof typeof TOKEN]: string };

/** The colours as they stand where `read` looks — a computed style's `getPropertyValue`. */
export const readMapPalette = (read: (token: string) => string): MapPalette =>
  Object.fromEntries(Object.entries(TOKEN).map(([part, token]) => [part, read(token).trim()])) as MapPalette;

const SOURCE = 'map';
/** Whether a thing on the map is an area or a line, which one layer of the file holds both of. */
const SHAPE: ExpressionSpecification = ['geometry-type'];
/**
 * `globals.css`'s own face, already on the page. **Two names, for how the library reads them**: the weight is told from
 * the first name's words, and the list is then handed to the browser as families, where only the second is one.
 */
const LETTERS = ['Onest Medium', 'Onest'];
const TOWN_LETTERS = ['Onest SemiBold', 'Onest'];

/** The part of a town that is built on, which is what makes its shape readable from far off. */
const BUILT = ['residential', 'industrial', 'commercial', 'railway'];

/** Greenery a reader steers by, among the uses of land the file names. */
const GREEN = ['park', 'forest', 'wood', 'grass', 'meadow', 'garden', 'nature_reserve', 'recreation_ground', 'cemetery', 'golf_course', 'pitch'];

/** What a person says when they explain where a building is. */
const LANDMARKS = [
  'park',
  'school',
  'university',
  'college',
  'hospital',
  'station',
  'train_station',
  'bus_station',
  'townhall',
  'stadium',
  'theatre',
  'library',
  'museum',
  'place_of_worship',
  'marketplace',
  'cemetery',
];

const ofKind = (kinds: readonly string[]): ExpressionSpecification => ['in', ['get', 'kind'], ['literal', [...kinds]]];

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

export function mapStyle(input: {
  readonly palette: MapPalette;
  readonly locale: string;
  readonly extent: MapExtent;
  readonly tileAddress: string;
}): StyleSpecification {
  const { palette, extent } = input;
  /** In the reader's language, else as the place is called there. */
  const name: ExpressionSpecification = ['coalesce', ['get', `name:${input.locale}`], ['get', 'name']];
  const written = { 'text-color': palette.label, 'text-halo-color': palette.halo, 'text-halo-width': 1.6 };
  const drawn = { source: SOURCE, layout: { 'line-cap': 'round', 'line-join': 'round' } } as const;

  /** The three kinds of street, narrowest first, so a main road lies over the lanes that meet it. */
  const streets = [
    {
      id: 'lanes',
      kinds: ['path', 'other'],
      from: 14,
      body: { colour: palette.road, wide: { far: 0.4, near: 3, closest: 8 } },
      edge: { colour: palette.roadEdge, wide: { far: 0.8, near: 4.4, closest: 9.6 } },
    },
    {
      id: 'streets',
      kinds: ['minor_road'],
      from: 11.5,
      body: { colour: palette.road, wide: { far: 0.9, near: 9, closest: 21 } },
      edge: { colour: palette.roadEdge, wide: { far: 1.7, near: 11, closest: 23 } },
    },
    {
      id: 'main-roads',
      kinds: ['major_road', 'highway'],
      from: 5,
      body: { colour: palette.mainRoad, wide: { far: 2.2, near: 13, closest: 29 } },
      edge: { colour: palette.mainRoadEdge, wide: { far: 3.6, near: 15.2, closest: 31.4 } },
    },
  ];
  /** Every edge before any body, or a junction would be crossed by the outline of the street it joins. */
  const roads = [
    ...streets.map((street) => ({ id: `${street.id}-edge`, street, ...street.edge })),
    ...streets.map((street) => ({ id: street.id, street, ...street.body })),
  ].map(
    ({ id, street, colour, wide }): LayerSpecification => ({
      id,
      type: 'line',
      ...drawn,
      'source-layer': 'roads',
      minzoom: street.from,
      filter: ofKind(street.kinds),
      paint: { 'line-color': colour, 'line-width': width(wide) },
    }),
  );

  const layers: LayerSpecification[] = [
    { id: 'ground', type: 'background', paint: { 'background-color': palette.ground } },
    {
      id: 'built',
      type: 'fill',
      source: SOURCE,
      'source-layer': 'landuse',
      filter: ofKind(BUILT),
      paint: { 'fill-color': palette.built },
    },
    {
      id: 'green',
      type: 'fill',
      source: SOURCE,
      'source-layer': 'landuse',
      filter: ofKind(GREEN),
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
      paint: { 'line-color': palette.water, 'line-width': 2.5 },
    },
    {
      id: 'buildings',
      type: 'fill',
      source: SOURCE,
      'source-layer': 'buildings',
      filter: ['==', SHAPE, 'Polygon'],
      paint: { 'fill-color': palette.building, 'fill-outline-color': palette.buildingEdge },
    },
    ...roads,
    {
      id: 'railways',
      type: 'line',
      ...drawn,
      'source-layer': 'roads',
      minzoom: 10,
      filter: ['==', ['get', 'kind'], 'rail'],
      paint: { 'line-color': palette.railway, 'line-width': 1.4, 'line-dasharray': [4, 2] },
    },
    {
      id: 'borders',
      type: 'line',
      ...drawn,
      'source-layer': 'boundaries',
      filter: ['==', ['get', 'kind'], 'country'],
      paint: { 'line-color': palette.label, 'line-width': 1.2, 'line-opacity': 0.6 },
    },
    {
      id: 'house-numbers',
      type: 'symbol',
      source: SOURCE,
      'source-layer': 'buildings',
      minzoom: 16,
      filter: ['==', ['get', 'kind'], 'address'],
      layout: { 'text-field': ['get', 'addr_housenumber'], 'text-font': LETTERS, 'text-size': 11 },
      paint: written,
    },
    {
      id: 'places',
      type: 'symbol',
      source: SOURCE,
      'source-layer': 'pois',
      minzoom: 14,
      filter: ofKind(LANDMARKS),
      layout: { 'text-field': name, 'text-font': LETTERS, 'text-size': 11, 'text-max-width': 8 },
      paint: { ...written, 'text-color': palette.place },
    },
    {
      id: 'street-names',
      type: 'symbol',
      source: SOURCE,
      'source-layer': 'roads',
      minzoom: 12,
      layout: {
        'symbol-placement': 'line',
        // A long street says its name again before the reader has lost it.
        'symbol-spacing': 200,
        'text-field': name,
        'text-font': LETTERS,
        'text-size': ['interpolate', ['linear'], ['zoom'], 12, 10.5, 16, 12.5],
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
        'text-font': TOWN_LETTERS,
        'text-size': ['interpolate', ['linear'], ['zoom'], 6, 11, 12, 17],
        // The larger town keeps its name where two would touch.
        'symbol-sort-key': ['-', 0, ['coalesce', ['get', 'population_rank'], 0]],
      },
      paint: { ...written, 'text-color': palette.town, 'text-halo-width': 2 },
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
