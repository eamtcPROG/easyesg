import { APPEARANCE, type MapExtent, type NearbyPoint } from '@easyesg/contracts';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppearanceProvider } from '@/features/appearance/components/appearance-provider';
import ro from '@/messages/ro.json';
import { fakeLibrary } from '@/test/fake-map';
import { usePinMove } from '../map/use-pin-move';
import { LargerMap } from './larger-map';

vi.mock('@/features/appearance/actions/actions', () => ({ chooseAppearanceAction: vi.fn() }));
vi.mock('maplibre-gl', async () => (await import('@/test/fake-map')).fakeMapLibrary);

const WORDS = ro.organization.location.map;
const MOLDOVA: MapExtent = { west: 26, south: 45, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };
const MIDDLE: NearbyPoint = { latitude: '46.900000', longitude: '29.000000' };

const mounted = (given: { readonly point: NearbyPoint | null; readonly address?: string | null }) => {
  const onPlace = vi.fn();
  const onClose = vi.fn();
  function Larger({ point, address }: { readonly point: NearbyPoint | null; readonly address: string | null }) {
    const move = usePinMove({ point, onPlace });
    return (
      <LargerMap
        extent={MOLDOVA}
        site={{ position: 1, title: 'Amplasament 1 — Hala', address, point, near: () => null }}
        town={null}
        move={move}
        onClose={onClose}
        onFault={vi.fn()}
      />
    );
  }
  const element = (point: NearbyPoint | null) => (
    <NextIntlClientProvider locale="ro" messages={{ organization: ro.organization }}>
      <AppearanceProvider kept={APPEARANCE.AUTOMATIC}>
        <Larger point={point} address={given.address ?? null} />
      </AppearanceProvider>
    </NextIntlClientProvider>
  );
  const { rerender } = render(element(given.point));
  act(() => fakeLibrary.latest().fire('load'));
  return { onPlace, onClose, move: (point: NearbyPoint | null) => rerender(element(point)) };
};

/** The larger map (task 315): the card's, with nothing behind it to scroll. */
describe('LargerMap', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fakeLibrary.reset();
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  });
  afterEach(() => vi.useRealTimers());

  it('is the site’s, said by its title and its address', () => {
    mounted({ point: MIDDLE, address: 'Strada Independenței 12, Bălți' });
    const dialogue = screen.getByRole('dialog', { name: 'Amplasament 1 — Hala' });
    expect(dialogue).toHaveAccessibleDescription('Strada Independenței 12, Bălți');
    expect(within(dialogue).getByRole('group', { name: 'Harta amplasamentului 1' })).toBeInTheDocument();
  });

  it('answers the wheel by itself and one finger alone', () => {
    mounted({ point: MIDDLE });
    expect(fakeLibrary.drawn[0]?.options).toMatchObject({ cooperativeGestures: false, scrollZoom: true, keyboard: false });
  });

  it('goes back to the pin, no further off than it is seen to be a building', () => {
    mounted({ point: MIDDLE });
    fireEvent.click(screen.getByRole('button', { name: WORDS.backToPin }));
    expect(fakeLibrary.latest().jumpTo).toHaveBeenCalledExactlyOnceWith({ center: [29, 46.9], zoom: 16 });
  });

  it('has no pin to go back to before there is one', () => {
    mounted({ point: null });
    expect(screen.queryByRole('button', { name: WORDS.backToPin })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: WORDS.placeInMiddle })).toBeInTheDocument();
  });

  it('makes a move at once, says where the pin is, and only closes at the end', () => {
    const { onPlace, onClose, move } = mounted({ point: MIDDLE });
    act(() => {
      fakeLibrary.latest().fire('click', { lngLat: { lng: 28.5, lat: 47.25 } });
      vi.advanceTimersByTime(300);
    });
    expect(onPlace).toHaveBeenCalledExactlyOnceWith({ latitude: '47.250000', longitude: '28.500000' });
    move({ latitude: '47.25', longitude: '28.5' });
    expect(screen.getByRole('button', { name: WORDS.undo })).toBeInTheDocument();
    expect(screen.getByText('47.25, 28.5')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: WORDS.done }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onPlace).toHaveBeenCalledOnce();
  });
});
