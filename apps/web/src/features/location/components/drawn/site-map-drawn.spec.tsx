import type { MapExtent } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SiteMapDrawn } from './site-map-drawn';

vi.mock('../map/card-map', () => ({ CardMap: () => <p>harta cardului</p> }));
vi.mock('../map/still-map', () => ({ StillMap: () => <p>harta fixă</p> }));
vi.mock('../larger/larger-map', () => ({ LargerMap: () => <p>harta mare</p> }));

const MOLDOVA: MapExtent = { west: 26, south: 45, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };

const drawn = ({ phone, larger }: { readonly phone: boolean; readonly larger: boolean }) => {
  vi.stubGlobal('matchMedia', () => ({ matches: phone, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  render(
    <SiteMapDrawn
      extent={MOLDOVA}
      site={{ position: 1, title: 'Amplasament 1', address: null, point: null, near: () => null }}
      town={null}
      move={{ place: vi.fn(), moved: false, undo: vi.fn() }}
      larger={larger}
      onLarger={vi.fn()}
      onClose={vi.fn()}
      onFault={vi.fn()}
    />,
  );
};

/** Which of a site's maps is drawn (task 315). */
describe('SiteMapDrawn', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('is one the pin is moved on where there is room', () => {
    drawn({ phone: false, larger: false });
    expect(screen.getByText('harta cardului')).toBeInTheDocument();
    expect(screen.queryByText('harta mare')).not.toBeInTheDocument();
  });

  it('is a picture on a phone, with the larger map over it once asked for', () => {
    drawn({ phone: true, larger: true });
    expect(screen.getByText('harta fixă')).toBeInTheDocument();
    expect(screen.queryByText('harta cardului')).not.toBeInTheDocument();
    expect(screen.getByText('harta mare')).toBeInTheDocument();
  });
});
