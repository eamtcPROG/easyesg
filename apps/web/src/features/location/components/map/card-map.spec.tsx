import { APPEARANCE, type MapExtent, type NearbyPoint } from '@easyesg/contracts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppearanceProvider } from '@/features/appearance/components/appearance-provider';
import ro from '@/messages/ro.json';
import { fakeLibrary } from '@/test/fake-map';
import { MAP_FAULT } from '../../tools/site-standing';
import { CardMap } from './card-map';
import { usePinMove } from './use-pin-move';

vi.mock('@/features/appearance/actions/actions', () => ({ chooseAppearanceAction: vi.fn() }));
vi.mock('maplibre-gl', async () => (await import('@/test/fake-map')).fakeMapLibrary);

const WORDS = ro.organization.location.map;
const MOLDOVA: MapExtent = { west: 26, south: 45, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };
const MIDDLE: NearbyPoint = { latitude: '46.900000', longitude: '29.000000' };
const ELSEWHERE: NearbyPoint = { latitude: '20.500000', longitude: '28.500000' };
const BALTI: NearbyPoint = { latitude: '47.761200', longitude: '27.928900' };

interface Given {
  readonly point: NearbyPoint | null;
  readonly town?: NearbyPoint | null;
}

const mounted = (given: Given) => {
  const onPlace = vi.fn();
  const onFault = vi.fn();
  const onLarger = vi.fn();
  function Card({ point, town = null }: Given) {
    const move = usePinMove({ point, onPlace });
    return (
      <CardMap
        extent={MOLDOVA}
        site={{ position: 1, title: 'Amplasament 1', address: null, point, near: () => null }}
        town={town}
        move={move}
        onLarger={onLarger}
        onFault={onFault}
      />
    );
  }
  const element = (next: Given) => (
    <NextIntlClientProvider locale="ro" messages={{ organization: ro.organization }}>
      <AppearanceProvider kept={APPEARANCE.AUTOMATIC}>
        <Card {...next} />
      </AppearanceProvider>
    </NextIntlClientProvider>
  );
  const { rerender, unmount } = render(element(given));
  return { onPlace, onFault, onLarger, unmount, move: (next: Given) => rerender(element(next)) };
};

const ready = () => {
  const map = fakeLibrary.latest();
  act(() => map.fire('load'));
  return map;
};

const press = (at: { readonly lng: number; readonly lat: number }) =>
  act(() => {
    fakeLibrary.latest().fire('click', { lngLat: at });
    vi.advanceTimersByTime(300);
  });

/** A site's map on its card, as the library draws it (tasks 292, 315) — what is asked of it, and what comes of what it says. */
describe('CardMap', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fakeLibrary.reset();
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  });
  afterEach(() => vi.useRealTimers());

  it('leaves a plain wheel and the keys to the page, and comes nearer by every other way', () => {
    mounted({ point: MIDDLE });
    expect(fakeLibrary.drawn[0]?.options).toMatchObject({
      // With this on, the library answers the wheel only with Ctrl or ⌘ held and a finger only beside another.
      cooperativeGestures: true,
      scrollZoom: true,
      doubleClickZoom: true,
      keyboard: false,
      boxZoom: false,
      dragRotate: false,
      attributionControl: false,
      locale: {
        'CooperativeGesturesHandler.WindowsHelpText': WORDS.gestures.ctrl,
        'CooperativeGesturesHandler.MacHelpText': WORDS.gestures.command,
        'CooperativeGesturesHandler.MobileHelpText': WORDS.gestures.fingers,
      },
    });
    expect(fakeLibrary.latest().touchZoomRotate.disableRotation).toHaveBeenCalledOnce();
  });

  it('is no stop for the keyboard, which has nothing to do on it', () => {
    mounted({ point: MIDDLE });
    expect(ready().canvas.tabIndex).toBe(-1);
  });

  it('credits the map’s makers with a way to them', () => {
    mounted({ point: MIDDLE });
    expect(screen.getByRole('link', { name: new RegExp(WORDS.credit, 'u') })).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/copyright',
    );
  });

  it('puts the pin where the map is pressed, and nowhere outside the country', () => {
    const { onPlace } = mounted({ point: null });
    ready();
    expect(screen.getByText(WORDS.place)).toBeInTheDocument();
    press({ lng: 28.5, lat: 47.25 });
    expect(onPlace).toHaveBeenCalledExactlyOnceWith({ latitude: '47.250000', longitude: '28.500000' });
    press({ lng: 24, lat: 47.25 });
    expect(onPlace).toHaveBeenCalledOnce();
  });

  it('moves no pin for a double press, which only comes nearer', () => {
    const { onPlace } = mounted({ point: MIDDLE });
    const map = ready();
    act(() => {
      map.fire('click', { lngLat: { lng: 28.5, lat: 47.25 } });
      vi.advanceTimersByTime(120);
      map.fire('click', { lngLat: { lng: 28.5, lat: 47.25 } });
      vi.advanceTimersByTime(1_000);
    });
    expect(onPlace).not.toHaveBeenCalled();
  });

  it('puts the pin in the middle at a button, and hands it the focus', () => {
    const { onPlace, move } = mounted({ point: null });
    ready();
    fireEvent.click(screen.getByRole('button', { name: WORDS.placeInMiddle }));
    expect(onPlace).toHaveBeenCalledExactlyOnceWith(MIDDLE);
    move({ point: MIDDLE });
    expect(screen.getByRole('button', { name: /46\.9, 29\./u })).toHaveFocus();
    expect(screen.queryByRole('button', { name: WORDS.placeInMiddle })).not.toBeInTheDocument();
  });

  it('says the pin moved and the address did not, and puts it back with the focus on it', () => {
    const { onPlace, move } = mounted({ point: MIDDLE });
    ready();
    expect(screen.getByRole('status')).toHaveTextContent(WORDS.adjust);
    press({ lng: 28.5, lat: 47.25 });
    // The field keeps a point without the zeros the map writes it with.
    move({ point: { latitude: '47.25', longitude: '28.5' } });
    expect(screen.getByRole('status')).toHaveTextContent(WORDS.moved);
    expect(screen.getByRole('status')).toHaveTextContent('47.25, 28.5');

    fireEvent.click(screen.getByRole('button', { name: WORDS.undo }));
    expect(onPlace).toHaveBeenLastCalledWith(MIDDLE);
    move({ point: MIDDLE });
    expect(screen.getByRole('status')).toHaveTextContent(WORDS.adjust);
    expect(screen.queryByRole('button', { name: WORDS.undo })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /46\.9, 29\./u })).toHaveFocus();
  });

  it('goes to a place chosen elsewhere, and stays where it is for one chosen on it', () => {
    const { move } = mounted({ point: MIDDLE });
    const map = ready();
    press({ lng: 28.5, lat: 47.25 });
    move({ point: { latitude: '47.250000', longitude: '28.500000' } });
    expect(map.jumpTo).not.toHaveBeenCalled();
    move({ point: BALTI });
    expect(map.jumpTo).toHaveBeenCalledExactlyOnceWith({ center: [27.9289, 47.7612], zoom: 16 });
  });

  it('stays where it is for a place already in view near enough to tell a street', () => {
    const { move } = mounted({ point: MIDDLE });
    const map = ready();
    act(() => map.easeTo({ zoom: 17 }));
    move({ point: { latitude: '46.950000', longitude: '29.050000' } });
    expect(map.jumpTo).not.toHaveBeenCalled();
    move({ point: ELSEWHERE });
    expect(map.jumpTo).toHaveBeenCalledOnce();
  });

  it('opens on the site’s town, and goes to one found while it opens', () => {
    mounted({ point: null, town: BALTI });
    expect(fakeLibrary.drawn[0]?.options).toMatchObject({ center: [27.9289, 47.7612], zoom: 13.2 });

    const later = mounted({ point: null });
    expect(fakeLibrary.drawn[1]?.options).toMatchObject({ bounds: [26, 45, 30.2, 48.5] });
    later.move({ point: null, town: BALTI });
    expect(fakeLibrary.latest().jumpTo).toHaveBeenCalledExactlyOnceWith({ center: [27.9289, 47.7612], zoom: 13.2 });
  });

  it('takes the map from nobody: a town found once the reader has moved it, or placed the pin, moves nothing', () => {
    const { move } = mounted({ point: null });
    const map = ready();
    act(() => map.fire('dragstart'));
    move({ point: null, town: BALTI });
    expect(map.jumpTo).not.toHaveBeenCalled();

    const placed = mounted({ point: MIDDLE });
    placed.move({ point: MIDDLE, town: BALTI });
    expect(fakeLibrary.latest().jumpTo).not.toHaveBeenCalled();
  });

  it('offers a larger one', () => {
    const { onLarger } = mounted({ point: MIDDLE });
    ready();
    fireEvent.click(screen.getByRole('button', { name: WORDS.larger }));
    expect(onLarger).toHaveBeenCalledOnce();
  });

  it('says it cannot be drawn where the browser refuses', () => {
    fakeLibrary.refuses = true;
    const { onFault } = mounted({ point: MIDDLE });
    expect(onFault).toHaveBeenCalledExactlyOnceWith(MAP_FAULT.UNDRAWABLE);
  });

  it('says it cannot be reached where the first tile is lost, and keeps a map that already shows one', () => {
    const { onFault } = mounted({ point: MIDDLE });
    const map = fakeLibrary.latest();
    act(() => map.fire('sourcedata', { tile: { state: 'loaded' } }));
    act(() => map.fire('error', { tile: {}, error: new Error('503') }));
    expect(onFault).not.toHaveBeenCalled();

    const lost = mounted({ point: MIDDLE });
    act(() => fakeLibrary.latest().fire('error', { tile: {}, error: new Error('503') }));
    expect(lost.onFault).toHaveBeenCalledExactlyOnceWith(MAP_FAULT.UNREACHABLE);
  });

  it('is taken down with the screen, a press still waiting forgotten with it', () => {
    const { onPlace, unmount } = mounted({ point: MIDDLE });
    const map = ready();
    act(() => map.fire('click', { lngLat: { lng: 28.5, lat: 47.25 } }));
    expect(map.remove).not.toHaveBeenCalled();
    unmount();
    expect(map.remove).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1_000);
    expect(onPlace).not.toHaveBeenCalled();
  });
});
