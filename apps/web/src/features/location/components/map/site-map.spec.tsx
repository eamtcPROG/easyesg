import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { SITE_MAP, type SiteMapStanding } from '../../tools/site-standing';
import type { SiteMapDrawn } from '../drawn/site-map-drawn';
import { SiteMap } from './site-map';
import type { SiteMapState } from './use-site-map';

const town = vi.hoisted(() => ({ asked: [] as unknown[] }));
vi.mock('@/client/addresses/use-town-point', () => ({
  useTownPoint: (asked: unknown) => {
    town.asked.push(asked);
    return null;
  },
}));

const WORDS = ro.organization.location.map;
const MOLDOVA: MapExtent = { west: 26, south: 45, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };
const HERE: NearbyPoint = { latitude: '46.900000', longitude: '29.000000' };
const Drawn = (() => <p>harta desenată</p>) as unknown as typeof SiteMapDrawn;

const drawn = (
  standing: SiteMapStanding,
  { point = HERE, ...over }: Partial<SiteMapState> & { readonly point?: NearbyPoint | null } = {},
) => {
  const again = vi.fn();
  town.asked = [];
  render(
    <NextIntlClientProvider locale="ro" messages={{ organization: ro.organization }}>
      <SiteMap
        map={{
          standing,
          extent: MOLDOVA,
          Drawn,
          attempt: 0,
          retrying: false,
          larger: false,
          frame: () => undefined,
          fail: vi.fn(),
          again,
          enlarge: vi.fn(),
          close: vi.fn(),
          ...over,
        }}
        site={{ position: 1, title: 'Amplasament 1', address: null, point, near: () => null }}
        town="Bălți"
        onPlace={vi.fn()}
      />
    </NextIntlClientProvider>,
  );
  return { again };
};

/** A site's map, or what is said in its place (task 292; UX-90): each state it can be in, and none of them silent. */
describe('SiteMap', () => {
  it('draws the map once there is one to draw', () => {
    drawn(SITE_MAP.DRAWN);
    expect(screen.getByText('harta desenată')).toBeInTheDocument();
  });

  it.each([
    ['what it covers is read', SITE_MAP.READING, { extent: null, Drawn: null }],
    ['the library arrives', SITE_MAP.DRAWN, { Drawn: null }],
  ] as const)('says it is on its way until %s', (_until, standing, over) => {
    drawn(standing, over);
    expect(screen.getByRole('group', { name: /amplasamentului 1/u })).toHaveTextContent(WORDS.loading);
  });

  it('looks for the site’s town only where there is a map to open on it and no pin', () => {
    drawn(SITE_MAP.DRAWN, { point: null });
    expect(town.asked).toEqual([{ town: 'Bălți', wanted: true }]);
    drawn(SITE_MAP.DRAWN);
    expect(town.asked).toEqual([{ town: 'Bălți', wanted: false }]);
    drawn(SITE_MAP.DRAWN, { point: null, Drawn: null });
    expect(town.asked).toEqual([{ town: 'Bălți', wanted: false }]);
  });

  it.each([
    [SITE_MAP.OUTSIDE, WORDS.outside],
    [SITE_MAP.UNREADABLE, WORDS.unreadable],
    [SITE_MAP.UNDRAWABLE, WORDS.undrawable],
  ] as const)('says why there is none: %s', (standing, words) => {
    drawn(standing);
    expect(screen.getByText(words)).toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('offers a map that could not be reached again', () => {
    const { again } = drawn(SITE_MAP.UNREACHABLE);
    expect(screen.getByText(WORDS.unreachable)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: WORDS.again }));
    expect(again).toHaveBeenCalledOnce();
  });
});
