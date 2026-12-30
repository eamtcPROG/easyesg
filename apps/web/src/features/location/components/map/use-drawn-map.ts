'use client';

import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import { Map as MapLibreMap, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import { mapTileAddress } from '@/client/map/read-map-extent';
import { useAppearance } from '@/features/appearance/components/appearance-provider';
import { formatCoordinates } from '@/lib/coordinates';
import { mapStyle, readMapPalette } from '../../tools/map-style';
import { gesturesOf, type MapUse } from '../../tools/map-use';
import { MAP_START, isWithin, onMap, pointFromMap, roamingBounds, startingView } from '../../tools/map-view';
import { inView } from '../../tools/pin-move';
import { singlePress } from '../../tools/single-press';
import { MAP_FAULT, type MapFault } from '../../tools/site-standing';
import { MAP_MESSAGES } from '../shared/location-messages';
import { boxOf } from './map-box';
import { MEDIA, useMedia } from './use-media';

// The library reads its tiles in a worker of its own file, which the build has to be told to serve.
setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());

/** A building told from the next, the streets of a town, a district, and the closest the file's detail bears. */
const ZOOM = { BUILDING: 16, STREETS: 14, TOWN: 13.2, DISTRICT: 12, NEAREST: 18 } as const;

const STARTS_AT = {
  [MAP_START.CLOSE]: ZOOM.BUILDING,
  [MAP_START.TOWN]: ZOOM.TOWN,
  [MAP_START.AROUND]: ZOOM.DISTRICT,
} as const;

/** The library's own word for a tile that arrived. */
const TILE_LOADED = 'loaded';

export interface DrawnMap {
  /** Where the library draws. */
  readonly canvas: RefObject<HTMLDivElement | null>;
  /** The map once it has drawn, which is when anything can stand on it. */
  readonly map: MapLibreMap | null;
  /** Puts the pin somewhere on this map, which then stays as the reader left it. */
  readonly place: (point: NearbyPoint) => void;
}

/**
 * A site's map, drawn (tasks 292, 315; UC-19, `design_spec.md` S-07 as amended 30 Dec 2026): our own file through our own
 * api, in the page's own letters and colours, and a place pressed on it as a third way to put the pin where the site is.
 *
 * **The one module that imports the map library**, so what fetches it is one thing (`use-site-map.ts`). What stands over
 * the map — the pin, the buttons — is each use's own, and so is what the map answers to (`tools/map-use.ts`).
 *
 * **The view follows a place chosen elsewhere and never one chosen here**, and one chosen elsewhere that the reader
 * already sees near enough moves nothing. Until there is a pin it opens on the site's town, and goes to one found while
 * it opens — unless the reader has moved the map, which is then theirs.
 */
export function useDrawnMap({
  use,
  extent,
  point,
  town,
  near,
  onPlace,
  onFault,
}: {
  readonly use: MapUse;
  readonly extent: MapExtent;
  readonly point: NearbyPoint | null;
  /** The site's town, once it is found. */
  readonly town: NearbyPoint | null;
  /** Another of the company's sites, which an empty map opens around. */
  readonly near: () => NearbyPoint | null;
  /** `null` for a picture of a place, which nothing is put on. */
  readonly onPlace: ((point: NearbyPoint) => void) | null;
  readonly onFault: (fault: MapFault) => void;
}): DrawnMap {
  const t = useTranslations(MAP_MESSAGES);
  const locale = useLocale();
  const { appearance } = useAppearance();
  const deviceDark = useMedia(MEDIA.DARK);
  const canvas = useRef<HTMLDivElement>(null);
  /** From the moment it is made; `map` waits until it has drawn. */
  const made = useRef<MapLibreMap | null>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const standsAt = point === null ? '' : formatCoordinates(point);
  const settled = useRef(standsAt);
  const openedOn = useRef(town);
  const theirs = useRef(false);

  const painted = (container: HTMLElement): StyleSpecification => {
    const tokens = getComputedStyle(container);
    return mapStyle({
      palette: readMapPalette((token) => tokens.getPropertyValue(token)),
      locale,
      extent,
      tileAddress: mapTileAddress(window.location.origin),
    });
  };

  const place = (next: NearbyPoint) => {
    if (onPlace === null) return;
    settled.current = formatCoordinates(next);
    onPlace(next);
  };

  const press = useEffectEvent((lngLat: { readonly lng: number; readonly lat: number }) => {
    const pressed = pointFromMap(lngLat);
    if (isWithin({ point: pressed, extent })) place(pressed);
  });
  const fail = useEffectEvent(onFault);
  const draw = useEffectEvent((container: HTMLElement): MapLibreMap => {
    const start = startingView({ point, town, near: near(), extent });
    return new MapLibreMap({
      container,
      style: painted(container),
      ...(start.kind === MAP_START.WHOLE
        ? { bounds: [extent.west, extent.south, extent.east, extent.north], fitBoundsOptions: { padding: 12 } }
        : { center: [start.longitude, start.latitude], zoom: STARTS_AT[start.kind] }),
      maxBounds: roamingBounds(extent),
      maxZoom: ZOOM.NEAREST,
      renderWorldCopies: false,
      attributionControl: false,
      ...gesturesOf(use),
      locale: {
        'CooperativeGesturesHandler.WindowsHelpText': t('gestures.ctrl'),
        'CooperativeGesturesHandler.MacHelpText': t('gestures.command'),
        'CooperativeGesturesHandler.MobileHelpText': t('gestures.fingers'),
      },
    });
  });

  useEffect(() => {
    const container = canvas.current;
    if (container === null) return;
    let drawing: MapLibreMap;
    try {
      drawing = draw(container);
    } catch {
      // No WebGL, or none left to give: the library throws, and the fields are how the site is answered.
      fail(MAP_FAULT.UNDRAWABLE);
      return;
    }
    made.current = drawing;
    // The library makes its canvas a tab stop even with its keys off, inside what is hidden from assistive technology.
    drawing.getCanvas().tabIndex = -1;
    // Two fingers come nearer and never turn it.
    drawing.touchZoomRotate.disableRotation();
    let shows = false;
    drawing.on('sourcedata', (event) => {
      if ((event.tile as { readonly state?: string } | undefined)?.state === TILE_LOADED) shows = true;
    });
    drawing.on('error', (event) => {
      // A tile lost later leaves a patch of a map that is otherwise there.
      if (!shows) fail('tile' in event ? MAP_FAULT.UNREACHABLE : MAP_FAULT.UNDRAWABLE);
    });
    drawing.on('load', () => setMap(drawing));
    const taken = () => {
      theirs.current = true;
    };
    drawing.on('dragstart', taken);
    drawing.on('zoomstart', taken);
    const presses = singlePress(press);
    drawing.on('click', (event) => presses.press(event.lngLat));
    return () => {
      presses.cancel();
      made.current = null;
      setMap(null);
      drawing.remove();
    };
  }, []);

  const repaint = useEffectEvent((drawn: MapLibreMap) => {
    if (canvas.current !== null) drawn.setStyle(painted(canvas.current));
  });
  useEffect(() => {
    if (map !== null) repaint(map);
  }, [map, appearance, deviceDark]);

  const follow = useEffectEvent((drawn: MapLibreMap) => {
    if (point === null || settled.current === standsAt) return;
    const { longitude, latitude } = onMap(point);
    const seen = inView({ at: drawn.project([longitude, latitude]), box: boxOf(drawn) });
    if (seen && drawn.getZoom() >= ZOOM.STREETS) return;
    drawn.jumpTo({ center: [longitude, latitude], zoom: ZOOM.BUILDING });
  });
  useEffect(() => {
    if (map === null) return;
    follow(map);
    settled.current = standsAt;
  }, [map, standsAt]);

  /** Before the map has drawn as after it: the town is most often found while the first tiles are on their way. */
  const openOn = useEffectEvent((at: NearbyPoint) => {
    if (point !== null || theirs.current || made.current === null || !isWithin({ point: at, extent })) return;
    const { longitude, latitude } = onMap(at);
    made.current.jumpTo({ center: [longitude, latitude], zoom: ZOOM.TOWN });
    theirs.current = false;
  });
  useEffect(() => {
    if (town === null || town === openedOn.current) return;
    openedOn.current = town;
    openOn(town);
  }, [town]);

  return { canvas, map, place };
}
