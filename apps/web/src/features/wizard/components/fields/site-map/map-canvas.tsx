'use client';

import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { Move } from 'lucide-react';
import { Map as MapLibreMap, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { mapTileAddress } from '@/client/map/read-map-extent';
import { useAppearance } from '@/features/appearance/components/appearance-provider';
import { formatCoordinates } from '@/lib/coordinates';
import { mapStyle, readMapPalette } from '../../../tools/map-style';
import { MAP_START, isWithin, onMap, pointFromMap, roamingBounds, startingView } from '../../../tools/map-view';
import { MAP_FAULT, type MapFault } from '../../../tools/site-standing';
import { SITE_MESSAGES } from '../shared/step-messages';
import styles from '../styles/site-map.module.css';
import { MapPin } from './map-pin';
import { MapZoom } from './map-zoom';
import { useDeviceDark } from './use-device-dark';

// The library reads its tiles in a worker of its own file, which the build has to be told to serve.
setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());

/** Near enough to tell a building from the next, a district, and the closest the file's detail bears. */
const ZOOM = { BUILDING: 16, DISTRICT: 12, NEAREST: 18 } as const;

/** The library's own word for a tile that arrived. */
const TILE_LOADED = 'loaded';

const COPYRIGHT = 'https://www.openstreetmap.org/copyright';

/**
 * A site's map, drawn (task 292; UC-19, `design_spec.md` S-07 as amended 22 Dec 2026): our own file through our own api,
 * a pin over it, and a place pressed on it as a third way to put the pin where the site is.
 *
 * **The map takes nothing from the page**: the wheel scrolls the step and the arrow keys are the pin's, so it moves by a
 * pointer or two fingers, and nearer by its buttons. **It is a picture to assistive technology**, silent: the pin's name
 * and the coordinates field say where the site is.
 *
 * Fetched when a reader first comes near one (`use-site-map.ts`), with the library — nothing here is in a step's first
 * load.
 */
export function MapCanvas({
  extent,
  position,
  point,
  near,
  onPlace,
  onFault,
}: {
  readonly extent: MapExtent;
  readonly position: number;
  readonly point: NearbyPoint | null;
  /** Another of the company's sites, which an empty map opens around. */
  readonly near: () => NearbyPoint | null;
  readonly onPlace: (point: NearbyPoint) => void;
  readonly onFault: (fault: MapFault) => void;
}) {
  const t = useTranslations(`${SITE_MESSAGES}.map`);
  const locale = useLocale();
  const { appearance } = useAppearance();
  const deviceDark = useDeviceDark();
  const container = useRef<HTMLDivElement>(null);
  /** The map once it has drawn, which is when anything can stand on it. */
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const standsAt = point === null ? '' : formatCoordinates(point);
  /** Where the pin was last seen to: the view follows a place chosen elsewhere, never one chosen on the map. */
  const settled = useRef(standsAt);
  const focusPin = useRef(false);

  const painted = (canvas: HTMLElement): StyleSpecification => {
    const tokens = getComputedStyle(canvas);
    return mapStyle({
      palette: readMapPalette((token) => tokens.getPropertyValue(token)),
      locale,
      extent,
      tileAddress: mapTileAddress(window.location.origin),
    });
  };

  const place = (next: NearbyPoint) => {
    settled.current = formatCoordinates(next);
    onPlace(next);
  };

  const press = useEffectEvent((lngLat: { readonly lng: number; readonly lat: number }) => {
    const pressed = pointFromMap(lngLat);
    if (isWithin({ point: pressed, extent })) place(pressed);
  });
  const fail = useEffectEvent(onFault);
  const draw = useEffectEvent((canvas: HTMLElement): MapLibreMap => {
    const start = startingView({ point, near: near(), extent });
    return new MapLibreMap({
      container: canvas,
      style: painted(canvas),
      ...(start.kind === MAP_START.WHOLE
        ? { bounds: [extent.west, extent.south, extent.east, extent.north], fitBoundsOptions: { padding: 12 } }
        : {
            center: [start.longitude, start.latitude],
            zoom: start.kind === MAP_START.CLOSE ? ZOOM.BUILDING : ZOOM.DISTRICT,
          }),
      maxBounds: roamingBounds(extent),
      maxZoom: ZOOM.NEAREST,
      renderWorldCopies: false,
      scrollZoom: false,
      keyboard: false,
      boxZoom: false,
      doubleClickZoom: false,
      dragRotate: false,
      touchPitch: false,
      cooperativeGestures: true,
      attributionControl: false,
      locale: {
        'CooperativeGesturesHandler.WindowsHelpText': t('twoFingers'),
        'CooperativeGesturesHandler.MacHelpText': t('twoFingers'),
        'CooperativeGesturesHandler.MobileHelpText': t('twoFingers'),
      },
    });
  });

  useEffect(() => {
    const canvas = container.current;
    if (canvas === null) return;
    let made: MapLibreMap;
    try {
      made = draw(canvas);
    } catch {
      // No WebGL, or none left to give: the library throws, and the fields are how the site is answered.
      fail(MAP_FAULT.UNDRAWABLE);
      return;
    }
    // The library makes its canvas a tab stop even with its keys off, inside what is hidden from assistive technology.
    made.getCanvas().tabIndex = -1;
    let shows = false;
    made.on('sourcedata', (event) => {
      if ((event.tile as { readonly state?: string } | undefined)?.state === TILE_LOADED) shows = true;
    });
    made.on('error', (event) => {
      // A tile lost later leaves a patch of a map that is otherwise there.
      if (!shows) fail('tile' in event ? MAP_FAULT.UNREACHABLE : MAP_FAULT.UNDRAWABLE);
    });
    made.on('load', () => setMap(made));
    made.on('click', (event) => press(event.lngLat));
    return () => {
      setMap(null);
      made.remove();
    };
  }, []);

  const repaint = useEffectEvent((drawn: MapLibreMap) => {
    if (container.current !== null) drawn.setStyle(painted(container.current));
  });
  useEffect(() => {
    if (map !== null) repaint(map);
  }, [map, appearance, deviceDark]);

  const follow = useEffectEvent((drawn: MapLibreMap) => {
    if (point === null || settled.current === standsAt) return;
    const { longitude, latitude } = onMap(point);
    drawn.jumpTo({ center: [longitude, latitude], zoom: ZOOM.BUILDING });
  });
  useEffect(() => {
    if (map === null) return;
    follow(map);
    settled.current = standsAt;
  }, [map, standsAt]);

  return (
    <>
      <div className={styles.frame} role="group" aria-label={t('label', { position })}>
        <div ref={container} className={styles.canvas} aria-hidden="true" />
        {map === null ? (
          <p className={styles.loading} role="status">
            {t('loading')}
          </p>
        ) : (
          <>
            {point === null ? null : (
              <MapPin
                ref={(pin) => {
                  if (pin === null || !focusPin.current) return;
                  focusPin.current = false;
                  pin.focus();
                }}
                map={map}
                extent={extent}
                position={position}
                point={point}
                onPlace={place}
              />
            )}
            <MapZoom map={map} point={point} />
          </>
        )}
        <a className={styles.credit} href={COPYRIGHT} target="_blank" rel="noopener noreferrer">
          {t('credit')}
        </a>
      </div>
      {point === null ? (
        <div className={styles.beneath}>
          <p className={styles.how}>
            <Move aria-hidden="true" />
            {t('place')}
          </p>
          {map === null ? null : (
            <Button
              type="button"
              variant={BUTTON_VARIANT.SUBTLE}
              onClick={() => {
                focusPin.current = true;
                place(pointFromMap(map.getCenter()));
              }}
            >
              {t('placeInMiddle')}
            </Button>
          )}
        </div>
      ) : (
        <p className={styles.how}>
          <Move aria-hidden="true" />
          {t('adjust')}
        </p>
      )}
    </>
  );
}
