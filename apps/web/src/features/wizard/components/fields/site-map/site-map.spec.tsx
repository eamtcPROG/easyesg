import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { SITE_MAP, type SiteMapStanding } from '../../../tools/site-standing';
import type { MapCanvas } from './map-canvas';
import { SiteMap } from './site-map';
import type { SiteMapState } from './use-site-map';

const WORDS = ro.organization.wizard.site.map;
const MOLDOVA: MapExtent = { west: 26, south: 45, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };
const HERE: NearbyPoint = { latitude: '46.900000', longitude: '29.000000' };
const Drawn = (() => <p>harta desenată</p>) as unknown as typeof MapCanvas;

const drawn = (standing: SiteMapStanding, over: Partial<SiteMapState> = {}) => {
  const again = vi.fn();
  render(
    <NextIntlClientProvider locale="ro" messages={{ organization: ro.organization }}>
      <SiteMap
        position={1}
        map={{ standing, extent: MOLDOVA, Canvas: Drawn, attempt: 0, retrying: false, frame: () => undefined, fail: vi.fn(), again, ...over }}
        point={HERE}
        near={() => null}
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
    ['what it covers is read', SITE_MAP.READING, { extent: null, Canvas: null }],
    ['the library arrives', SITE_MAP.DRAWN, { Canvas: null }],
  ] as const)('says it is on its way until %s', (_until, standing, over) => {
    drawn(standing, over);
    expect(screen.getByRole('group', { name: /amplasamentului 1/u })).toHaveTextContent(WORDS.loading);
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
