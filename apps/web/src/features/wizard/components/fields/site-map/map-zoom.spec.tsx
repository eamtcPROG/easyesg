import { fireEvent, render, screen } from '@testing-library/react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';
import ro from '@/messages/ro.json';
import { FakeMap } from '@/test/fake-map';
import { MapZoom } from './map-zoom';

const WORDS = ro.organization.wizard.site.map;

const drawn = (point: { latitude: string; longitude: string } | null) => {
  const map = new FakeMap();
  render(
    <NextIntlClientProvider locale="ro" messages={{ organization: ro.organization }}>
      <MapZoom map={map as unknown as MapLibreMap} point={point} />
    </NextIntlClientProvider>,
  );
  return { map, closer: screen.getByRole('button', { name: WORDS.zoomIn }), further: screen.getByRole('button', { name: WORDS.zoomOut }) };
};

/** The map's two zoom buttons (task 292): the wheel is the page's, so these are how a map is brought nearer. */
describe('MapZoom', () => {
  it('goes nearer the pin while the pin is on screen, and nearer the middle otherwise', () => {
    const seen = drawn({ latitude: '46.900000', longitude: '29.000000' });
    fireEvent.click(seen.closer);
    expect(seen.map.easeTo).toHaveBeenCalledWith({ zoom: 13, around: [29, 46.9] });
  });

  it('goes nearer the middle for a pin off the box', () => {
    const { map, closer } = drawn({ latitude: '20.000000', longitude: '29.000000' });
    fireEvent.click(closer);
    expect(map.easeTo).toHaveBeenCalledWith({ zoom: 13 });
  });

  it('says it goes no further and keeps its focus', () => {
    const { map, closer, further } = drawn(null);
    for (let step = 0; step < 9; step += 1) fireEvent.click(closer);
    expect(map.getZoom()).toBe(18);
    expect(closer).toHaveAttribute('aria-disabled', 'true');
    expect(further).not.toHaveAttribute('aria-disabled', 'true');
  });
});
