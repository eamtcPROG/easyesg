'use client';

import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import { MapPin as PinGlyph } from 'lucide-react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
} from 'react';
import { formatCoordinates } from '@/lib/coordinates';
import { onMap, pointFromMap } from '../../../tools/map-view';
import { inView, keptIn, keptWithin, stepOf, type Place } from '../../../tools/pin-move';
import { SITE_MESSAGES } from '../shared/step-messages';
import styles from '../styles/site-map.module.css';
import { boxOf } from './map-box';
import { useMapReading } from './use-map-reading';

const PIN = { RESTING: 'resting', DRAGGED: 'dragged', STEPPED: 'stepped' } as const;

type PinState =
  /** `said` is where the last move left it, for a reader who cannot see it land. */
  | { readonly kind: typeof PIN.RESTING; readonly said: string | null }
  | { readonly kind: typeof PIN.DRAGGED | typeof PIN.STEPPED; readonly point: NearbyPoint };

/** How long the keys are still before the pin is taken to have arrived. */
const SETTLED = 800;

/**
 * A site's pin (task 292; `design_spec.md` §11.5's Map) — a button over the map, named by where it stands, moved by
 * dragging it or by the arrow keys, further with Shift.
 *
 * **It is ours and not the library's marker**, which is an image a pointer drags: no key reaches one. **A move is one
 * answer**, given when the pin is let go or the keys have been still a moment — an answer per step would be a change in
 * the report's history per step.
 */
export function MapPin({
  map,
  extent,
  position,
  point,
  onPlace,
  ref,
}: {
  readonly map: MapLibreMap;
  readonly extent: MapExtent;
  readonly position: number;
  readonly point: NearbyPoint;
  readonly onPlace: (point: NearbyPoint) => void;
  readonly ref?: Ref<HTMLButtonElement>;
}) {
  const t = useTranslations(`${SITE_MESSAGES}.map`);
  const [state, setState] = useState<PinState>({ kind: PIN.RESTING, said: null });
  /** From the pin's tip to where it was taken hold of. */
  const grip = useRef<Place>({ x: 0, y: 0 });

  const shown = state.kind === PIN.RESTING ? point : state.point;
  const placeOf = (where: NearbyPoint): Place => {
    const { longitude, latitude } = onMap(where);
    return map.project([longitude, latitude]);
  };
  const pointAt = ({ x, y }: Place): NearbyPoint =>
    keptWithin({ point: pointFromMap(map.unproject([x, y])), extent });
  // Two numbers as one string, which a reading of the map is compared by.
  const [left, top] = useMapReading(map, () => {
    const { x, y } = placeOf(shown);
    return `${x} ${y}`;
  }).split(' ');

  const settle = (landed: NearbyPoint) => {
    setState({ kind: PIN.RESTING, said: formatCoordinates(landed) });
    onPlace(landed);
  };

  const settleSteps = () => {
    if (state.kind === PIN.STEPPED) settle(state.point);
  };
  const settleStill = useEffectEvent(settleSteps);
  useEffect(() => {
    if (state.kind !== PIN.STEPPED) return;
    const still = setTimeout(settleStill, SETTLED);
    return () => clearTimeout(still);
  }, [state]);

  const step = (event: KeyboardEvent<HTMLButtonElement>) => {
    const by = stepOf(event);
    if (by === null || state.kind === PIN.DRAGGED) return;
    // The arrows are the page's scroll otherwise.
    event.preventDefault();
    const from = placeOf(shown);
    const to = pointAt({ x: from.x + by.x, y: from.y + by.y });
    if (!inView({ at: placeOf(to), box: boxOf(map) })) map.panBy([by.x, by.y], { animate: false });
    setState({ kind: PIN.STEPPED, point: to });
  };

  const take = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const from = placeOf(shown);
    grip.current = { x: event.clientX - from.x, y: event.clientY - from.y };
    setState({ kind: PIN.DRAGGED, point: shown });
  };

  const drag = (event: PointerEvent<HTMLButtonElement>) => {
    if (state.kind !== PIN.DRAGGED) return;
    const at = { x: event.clientX - grip.current.x, y: event.clientY - grip.current.y };
    setState({ kind: PIN.DRAGGED, point: pointAt(keptIn({ at, box: boxOf(map) })) });
  };

  const drop = () => {
    if (state.kind !== PIN.DRAGGED) return;
    if (state.point === point) setState({ kind: PIN.RESTING, said: null });
    else settle(state.point);
  };

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={styles.pin}
        data-dragging={state.kind === PIN.DRAGGED || undefined}
        style={{ '--pin-x': `${left}px`, '--pin-y': `${top}px` } as CSSProperties}
        aria-label={t('pin', { position, coordinates: formatCoordinates(shown) })}
        onKeyDown={step}
        onBlur={settleSteps}
        onPointerDown={take}
        onPointerMove={drag}
        onPointerUp={drop}
        onPointerCancel={() => setState({ kind: PIN.RESTING, said: null })}
      >
        <PinGlyph aria-hidden="true" />
      </button>
      <p className={styles.said} role="status">
        {state.kind === PIN.RESTING && state.said !== null ? t('moved', { coordinates: state.said }) : null}
      </p>
    </>
  );
}
