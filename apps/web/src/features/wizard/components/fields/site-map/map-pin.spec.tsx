import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { FakeMap } from '@/test/fake-map';
import { MapPin } from './map-pin';

const MOLDOVA: MapExtent = { west: 26, south: 45, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };
/** At 300, 110 of the fake map: its middle. */
const MIDDLE: NearbyPoint = { latitude: '46.900000', longitude: '29.000000' };

const drawn = (point: NearbyPoint = MIDDLE) => {
  const map = new FakeMap();
  const onPlace = vi.fn();
  const element = (at: NearbyPoint) => (
    <NextIntlClientProvider locale="ro" messages={{ organization: ro.organization }}>
      <MapPin map={map as unknown as MapLibreMap} extent={MOLDOVA} position={2} point={at} onPlace={onPlace} />
    </NextIntlClientProvider>
  );
  const { rerender } = render(element(point));
  return { map, onPlace, pin: screen.getByRole('button'), moveTo: (at: NearbyPoint) => rerender(element(at)) };
};

const at = (pin: HTMLElement) => [pin.style.getPropertyValue('--pin-x'), pin.style.getPropertyValue('--pin-y')];

/** The pin of a site, moved by hand (task 292; UC-19): by pointer and by keys alike, and never off the map. */
describe('MapPin', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // jsdom has pointer events and no capture of one.
    HTMLElement.prototype.setPointerCapture = vi.fn();
  });
  afterEach(() => vi.useRealTimers());

  it('stands at its point, named by where that is, and follows the map', () => {
    const { map, pin } = drawn();
    expect(pin).toHaveAccessibleName(/amplasamentului 2.*46\.9, 29\./u);
    expect(at(pin)).toEqual(['300px', '110px']);

    act(() => map.panBy([50, 0]));
    expect(at(pin)).toEqual(['250px', '110px']);
  });

  it('moves by the arrow keys, saying where it stands once they stop', () => {
    const { onPlace, pin } = drawn();
    fireEvent.keyDown(pin, { key: 'ArrowRight' });
    fireEvent.keyDown(pin, { key: 'ArrowUp', shiftKey: true });
    expect(at(pin)).toEqual(['305px', '60px']);
    expect(onPlace).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(onPlace).toHaveBeenCalledExactlyOnceWith({ latitude: '47.400000', longitude: '29.050000' });
    expect(screen.getByRole('status')).toHaveTextContent('47.4, 29.05');
  });

  it('keeps a step the reader leaves the pin straight after', () => {
    const { onPlace, pin } = drawn();
    fireEvent.keyDown(pin, { key: 'ArrowLeft' });
    fireEvent.blur(pin);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(onPlace).toHaveBeenCalledExactlyOnceWith({ latitude: '46.900000', longitude: '28.950000' });
  });

  it('takes the map along at its edge', () => {
    const { map, pin } = drawn({ latitude: '47.900000', longitude: '29.000000' });
    expect(at(pin)).toEqual(['300px', '10px']);
    fireEvent.keyDown(pin, { key: 'ArrowUp' });
    expect(map.panBy).toHaveBeenCalledOnce();
    expect(at(pin)).toEqual(['300px', '10px']);
  });

  it('is dragged by where it was taken hold of, and lets go where it is dropped', () => {
    const { onPlace, pin } = drawn();
    fireEvent.pointerDown(pin, { button: 0, pointerId: 1, clientX: 304, clientY: 90 });
    fireEvent.pointerMove(pin, { pointerId: 1, clientX: 344, clientY: 110 });
    expect(at(pin)).toEqual(['340px', '130px']);
    expect(onPlace).not.toHaveBeenCalled();

    fireEvent.pointerUp(pin, { pointerId: 1, clientX: 344, clientY: 110 });
    expect(onPlace).toHaveBeenCalledExactlyOnceWith({ latitude: '46.700000', longitude: '29.400000' });
  });

  it('is left where it was by a press that moves nothing, and by a drag the browser takes away', () => {
    const { onPlace, pin } = drawn();
    fireEvent.pointerDown(pin, { button: 0, pointerId: 1, clientX: 304, clientY: 90 });
    fireEvent.pointerUp(pin, { pointerId: 1, clientX: 304, clientY: 90 });
    fireEvent.pointerDown(pin, { button: 0, pointerId: 2, clientX: 304, clientY: 90 });
    fireEvent.pointerMove(pin, { pointerId: 2, clientX: 404, clientY: 90 });
    fireEvent.pointerCancel(pin, { pointerId: 2 });
    expect(at(pin)).toEqual(['300px', '110px']);
    expect(onPlace).not.toHaveBeenCalled();
  });

  it('goes where the coordinates are typed', () => {
    const { pin, moveTo } = drawn();
    moveTo({ latitude: '47.000000', longitude: '28.000000' });
    expect(at(pin)).toEqual(['200px', '100px']);
  });
});
