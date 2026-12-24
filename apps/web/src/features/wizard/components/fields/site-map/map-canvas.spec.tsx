import { APPEARANCE, type MapExtent, type NearbyPoint } from '@easyesg/contracts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppearanceProvider } from '@/features/appearance/components/appearance-provider';
import ro from '@/messages/ro.json';
import { FakeMap } from '@/test/fake-map';
import { MAP_FAULT } from '../../../tools/site-standing';
import { MapCanvas } from './map-canvas';

vi.mock('@/features/appearance/actions/actions', () => ({ chooseAppearanceAction: vi.fn() }));

const drawn: { map: FakeMap; options: Record<string, unknown> }[] = [];
let refuses = false;
vi.mock('maplibre-gl', () => ({
  setWorkerUrl: vi.fn(),
  Map: class extends FakeMap {
    constructor(options: Record<string, unknown>) {
      super();
      if (refuses) throw new Error('no WebGL');
      drawn.push({ map: this, options });
    }
  },
}));

const WORDS = ro.organization.wizard.site.map;
const MOLDOVA: MapExtent = { west: 26, south: 45, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };
const MIDDLE: NearbyPoint = { latitude: '46.900000', longitude: '29.000000' };

const mounted = (point: NearbyPoint | null) => {
  const onPlace = vi.fn();
  const onFault = vi.fn();
  const element = (at: NearbyPoint | null) => (
    <NextIntlClientProvider locale="ro" messages={{ organization: ro.organization }}>
      <AppearanceProvider kept={APPEARANCE.AUTOMATIC}>
        <MapCanvas extent={MOLDOVA} position={1} point={at} near={() => null} onPlace={onPlace} onFault={onFault} />
      </AppearanceProvider>
    </NextIntlClientProvider>
  );
  const { rerender, unmount } = render(element(point));
  return { onPlace, onFault, unmount, move: (at: NearbyPoint | null) => rerender(element(at)) };
};

const ready = () => {
  const map = drawn.at(-1)?.map;
  if (map === undefined) throw new Error('no map was drawn');
  act(() => map.fire('load'));
  return map;
};

/** A site's map as the library draws it (task 292) — what this asks of it, and what it does with what comes back. */
describe('MapCanvas', () => {
  beforeEach(() => {
    drawn.length = 0;
    refuses = false;
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  });

  it('leaves the wheel and the keys to the page', () => {
    mounted(MIDDLE);
    expect(drawn[0]?.options).toMatchObject({
      scrollZoom: false,
      keyboard: false,
      boxZoom: false,
      doubleClickZoom: false,
      dragRotate: false,
      cooperativeGestures: true,
      attributionControl: false,
    });
  });

  it('is no stop for the keyboard, which has nothing to do on it', () => {
    mounted(MIDDLE);
    expect(ready().canvas.tabIndex).toBe(-1);
  });

  it('credits the map’s makers with a way to them', () => {
    mounted(MIDDLE);
    expect(screen.getByRole('link', { name: new RegExp(WORDS.credit, 'u') })).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/copyright',
    );
  });

  it('puts the pin where the map is pressed, and nowhere outside the country', () => {
    const { onPlace } = mounted(null);
    const map = ready();
    act(() => map.fire('click', { lngLat: { lng: 28.5, lat: 47.25 } }));
    expect(onPlace).toHaveBeenCalledExactlyOnceWith({ latitude: '47.250000', longitude: '28.500000' });
    act(() => map.fire('click', { lngLat: { lng: 24, lat: 47.25 } }));
    expect(onPlace).toHaveBeenCalledOnce();
  });

  it('puts the pin in the middle at a button, and hands it the focus', () => {
    const { onPlace, move } = mounted(null);
    ready();
    fireEvent.click(screen.getByRole('button', { name: WORDS.placeInMiddle }));
    expect(onPlace).toHaveBeenCalledExactlyOnceWith(MIDDLE);
    move(MIDDLE);
    expect(screen.getByRole('button', { name: /46\.9, 29\./u })).toHaveFocus();
  });

  it('goes to a place chosen elsewhere, and stays where it is for one chosen on it', () => {
    const { move } = mounted(MIDDLE);
    const map = ready();
    act(() => map.fire('click', { lngLat: { lng: 28.5, lat: 47.25 } }));
    move({ latitude: '47.250000', longitude: '28.500000' });
    expect(map.jumpTo).not.toHaveBeenCalled();
    move({ latitude: '47.761200', longitude: '27.928900' });
    expect(map.jumpTo).toHaveBeenCalledExactlyOnceWith({ center: [27.9289, 47.7612], zoom: 16 });
  });

  it('says it cannot be drawn where the browser refuses', () => {
    refuses = true;
    const { onFault } = mounted(MIDDLE);
    expect(onFault).toHaveBeenCalledExactlyOnceWith(MAP_FAULT.UNDRAWABLE);
  });

  it('says it cannot be reached where the first tile is lost, and keeps a map that already shows one', () => {
    const { onFault } = mounted(MIDDLE);
    const map = drawn[0]?.map;
    act(() => map?.fire('sourcedata', { tile: { state: 'loaded' } }));
    act(() => map?.fire('error', { tile: {}, error: new Error('503') }));
    expect(onFault).not.toHaveBeenCalled();

    const lost = mounted(MIDDLE);
    act(() => drawn[1]?.map.fire('error', { tile: {}, error: new Error('503') }));
    expect(lost.onFault).toHaveBeenCalledExactlyOnceWith(MAP_FAULT.UNREACHABLE);
  });

  it('is taken down with the screen', () => {
    const { unmount } = mounted(MIDDLE);
    const map = ready();
    expect(map.remove).not.toHaveBeenCalled();
    unmount();
    expect(map.remove).toHaveBeenCalledOnce();
  });
});
