import { APPEARANCE, type MapExtent, type NearbyPoint } from '@easyesg/contracts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppearanceProvider } from '@/features/appearance/components/appearance-provider';
import ro from '@/messages/ro.json';
import { fakeLibrary } from '@/test/fake-map';
import { StillMap } from './still-map';

vi.mock('@/features/appearance/actions/actions', () => ({ chooseAppearanceAction: vi.fn() }));
vi.mock('maplibre-gl', async () => (await import('@/test/fake-map')).fakeMapLibrary);

const WORDS = ro.organization.location.map;
const MOLDOVA: MapExtent = { west: 26, south: 45, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };
const MIDDLE: NearbyPoint = { latitude: '46.900000', longitude: '29.000000' };

const mounted = (point: NearbyPoint | null) => {
  const onLarger = vi.fn();
  render(
    <NextIntlClientProvider locale="ro" messages={{ organization: ro.organization }}>
      <AppearanceProvider kept={APPEARANCE.AUTOMATIC}>
        <StillMap
          extent={MOLDOVA}
          site={{ position: 1, title: 'Amplasament 1', address: null, point, near: () => null }}
          town={null}
          onLarger={onLarger}
          onFault={vi.fn()}
        />
      </AppearanceProvider>
    </NextIntlClientProvider>,
  );
  act(() => fakeLibrary.latest().fire('load'));
  return { onLarger };
};

/** A site's map on a phone (task 315): it answers no finger, so the page scrolls over it. */
describe('StillMap', () => {
  beforeEach(() => {
    fakeLibrary.reset();
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  });

  it('answers no gesture and draws its pin as a picture', () => {
    mounted(MIDDLE);
    expect(fakeLibrary.drawn[0]?.options).toMatchObject({ interactive: false });
    expect(screen.queryByRole('button', { name: /46\.9/u })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: WORDS.zoomIn })).not.toBeInTheDocument();
  });

  it('leads to the map the pin is moved on, named by whether there is a pin', () => {
    const { onLarger } = mounted(MIDDLE);
    fireEvent.click(screen.getByRole('button', { name: WORDS.movePin }));
    expect(onLarger).toHaveBeenCalledOnce();
  });

  it('asks for a pin where the site has none', () => {
    mounted(null);
    expect(screen.getByRole('button', { name: WORDS.putPin })).toBeInTheDocument();
  });
});
