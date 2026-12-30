import type { CreateReportingEntityRequest, ReportingEntity } from '@easyesg/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SiteOnMap } from '@/features/location/components/map/site-on-map';
import type { PinMove } from '@/features/location/components/map/use-pin-move';
import ro from '@/messages/ro.json';
import { reportingEntity, storedSite } from '@/test/entity-fixture';
import { BALTI_BUILDING } from '@/test/site-fixture';
import { toFields, toRequest, type EntityFields } from '../../../tools/entity-fields';
import { SitesSection } from './sites-section';

const map = vi.hoisted(() => ({ failed: false }));
const EXTENT = { west: 26.6, south: 45.4, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };
vi.mock('@/client/map/use-map-extent', () => ({
  useMapExtent: () => ({ extent: map.failed ? null : EXTENT, failed: map.failed, reading: false, readAgain: vi.fn() }),
}));
/** The drawing stands in for itself: what it was given, and a press on it. */
vi.mock('@/features/location/components/drawn/site-map-drawn', () => ({
  SiteMapDrawn: ({ site: { title, address, point, near }, move }: { site: SiteOnMap; move: PinMove }) => (
    <>
      <output aria-label="pin">{point === null ? `lângă ${near()?.latitude ?? 'nimic'}` : `${point.latitude} ${point.longitude}`}</output>
      <output aria-label="hartă">{`${title} · ${address ?? 'fără adresă'}`}</output>
      <button type="button" onClick={() => move.place({ latitude: '47.100000', longitude: '28.100000' })}>
        apasă harta
      </button>
      {move.moved ? (
        <button type="button" onClick={move.undo}>
          anulează
        </button>
      ) : null}
    </>
  ),
}));
const search = vi.hoisted(() => ({ asked: [] as unknown[], answer: [] as unknown[] | null }));
vi.mock('@/client/addresses/search-addresses', () => ({
  searchAddresses: (input: { query: string; near: unknown }) => {
    search.asked.push(input);
    return Promise.resolve(search.answer);
  },
}));

const SITES = ro.organization.entities.record.sites;
const MAP = ro.organization.location.map;
const SEARCH = ro.organization.location.search;
const FIND = ro.organization.entities.record.addressSearch.label;
const COUNTRIES = [
  { value: 'MD', label: 'Republica Moldova' },
  { value: 'RO', label: 'România' },
];

function Harness({
  entity,
  archived,
  onSave,
}: {
  readonly entity: ReportingEntity;
  readonly archived: boolean;
  readonly onSave: (request: CreateReportingEntityRequest) => void;
}) {
  const { control, getValues, setValue, handleSubmit, reset, formState } = useForm<EntityFields>({
    mode: 'onTouched',
    defaultValues: toFields(entity),
  });
  return (
    <form onSubmit={(event) => void handleSubmit((fields) => onSave(toRequest(fields, [])))(event)}>
      <SitesSection form={{ control, getValues, setValue }} archived={archived} countries={COUNTRIES} />
      <output aria-label="modificat">{String(formState.isDirty)}</output>
      <button type="button" onClick={() => reset(toFields(entity))}>
        Renunță
      </button>
      <button type="submit">Salvează</button>
    </form>
  );
}

const open = (sites: ReportingEntity['sites'], archived = false) => {
  const onSave = vi.fn<(request: CreateReportingEntityRequest) => void>();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider
        locale="ro"
        messages={{ organization: ro.organization, vocabulary: { countries: { MD: 'Republica Moldova', RO: 'România' } } }}
      >
        <Harness entity={reportingEntity({ sites })} archived={archived} onSave={onSave} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  return { onSave, save: () => userEvent.click(screen.getByRole('button', { name: 'Salvează' })) };
};

const HALA = storedSite({ id: 's1', name: 'Hala', addressLine1: 'Strada Gării 8', locality: 'Orhei', postalCode: 'MD-3505', countryCode: 'MD' });
const row = (name: string) => within(screen.getByRole('group', { name }));
const changed = () => screen.getByLabelText('modificat').textContent;

/** A company's site, found by its address and placed on a map as the report's is (task 316; UC-52, FR-17). */
describe('PlacedSite', () => {
  beforeEach(() => {
    // What the country's list asks of a browser and jsdom has not.
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.scrollIntoView = () => undefined;
    map.failed = false;
    search.asked = [];
    search.answer = [BALTI_BUILDING];
  });

  it('fills the site from the address chosen, all but its name, and sends it with the save', async () => {
    const { onSave, save } = open([HALA]);
    expect(await screen.findByLabelText('pin')).toHaveTextContent('lângă nimic');

    await userEvent.type(row('Hala').getByRole('combobox', { name: FIND }), 'independentei 12 balti');
    await userEvent.click(await screen.findByRole('option', { name: /Independenței 12/u }));

    expect(row('Hala').getByRole('textbox', { name: SITES.address })).toHaveValue('Strada Independenței 12');
    expect(row('Hala').getByRole('textbox', { name: SITES.coordinates })).toHaveValue('47.7612, 27.9289');
    expect(screen.getByLabelText('pin')).toHaveTextContent('47.7612 27.9289');
    expect(screen.getByLabelText('hartă')).toHaveTextContent('Hala · Strada Independenței 12, Bălți');
    // Nothing leaves before the save.
    expect(changed()).toBe('true');
    expect(onSave).not.toHaveBeenCalled();
    await save();
    expect(onSave.mock.calls[0]?.[0].sites).toEqual([
      {
        id: 's1',
        name: 'Hala',
        addressLine1: 'Strada Independenței 12',
        locality: 'Bălți',
        postalCode: 'MD-3100',
        countryCode: 'MD',
        latitude: '47.7612',
        longitude: '27.9289',
      },
    ]);
  });

  it('writes the coordinates alone from a press on the map, and takes them back', async () => {
    open([{ ...HALA, latitude: '47.380000', longitude: '28.820000' }]);
    await userEvent.click(await screen.findByRole('button', { name: 'apasă harta' }));

    const coordinates = row('Hala').getByRole('textbox', { name: SITES.coordinates });
    expect(coordinates).toHaveValue('47.1, 28.1');
    expect(row('Hala').getByRole('textbox', { name: SITES.address })).toHaveValue('Strada Gării 8');
    expect(changed()).toBe('true');

    await userEvent.click(screen.getByRole('button', { name: 'anulează' }));
    expect(coordinates).toHaveValue('47.38, 28.82');
    // As it was stored: there is nothing left to save.
    expect(changed()).toBe('false');
  });

  it('follows coordinates typed by hand once the pair is whole, and keeps its map over text that is no pair', async () => {
    open([{ ...HALA, latitude: '47.380000', longitude: '28.820000' }]);
    const coordinates = row('Hala').getByRole('textbox', { name: SITES.coordinates });
    expect(await screen.findByLabelText('pin')).toHaveTextContent('47.38 28.82');

    await userEvent.clear(coordinates);
    await userEvent.type(coordinates, '47.5, 2');
    expect(screen.getByLabelText('pin')).toHaveTextContent('47.38 28.82');
    await userEvent.type(coordinates, '8.5');
    await userEvent.tab();
    expect(screen.getByLabelText('pin')).toHaveTextContent('47.5 28.5');

    await userEvent.type(coordinates, ' lângă gară');
    await userEvent.tab();
    expect(coordinates).toHaveAccessibleDescription(expect.stringContaining(SITES.coordinatesInvalid));
    expect(screen.getByLabelText('pin')).toHaveTextContent('lângă nimic');
    await userEvent.click(screen.getByRole('button', { name: 'apasă harta' }));
    expect(coordinates).toHaveValue('47.1, 28.1');
    expect(coordinates).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('gives back what was stored on a discard, and empties the search', async () => {
    open([HALA]);
    await userEvent.type(row('Hala').getByRole('combobox', { name: FIND }), 'independentei 12');
    await userEvent.click(await screen.findByRole('option', { name: /Independenței 12/u }));
    await userEvent.click(screen.getByRole('button', { name: 'Renunță' }));

    expect(row('Hala').getByRole('textbox', { name: SITES.address })).toHaveValue('Strada Gării 8');
    expect(row('Hala').getByRole('textbox', { name: SITES.coordinates })).toHaveValue('');
    expect(row('Hala').getByRole('combobox', { name: FIND })).toHaveValue('');
  });

  it('clears a refusal the choice has answered', async () => {
    const { onSave, save } = open([HALA]);
    const coordinates = row('Hala').getByRole('textbox', { name: SITES.coordinates });
    await userEvent.type(coordinates, 'lângă gară');
    await save();
    expect(onSave).not.toHaveBeenCalled();
    expect(coordinates).toHaveAttribute('aria-invalid', 'true');

    await userEvent.type(row('Hala').getByRole('combobox', { name: FIND }), 'independentei 12');
    await userEvent.click(await screen.findByRole('option', { name: /Independenței 12/u }));
    await waitFor(() => expect(coordinates).not.toHaveAttribute('aria-invalid', 'true'));
  });

  it('looks for an address, and opens its map, around the company’s other site, until that one is removed', async () => {
    open([{ ...HALA, latitude: '47.380000', longitude: '28.820000' }, storedSite({ id: 's2', name: 'Magazin' })]);
    await waitFor(() => expect(row('Magazin').getByLabelText('pin')).toHaveTextContent('lângă 47.38'));
    await userEvent.type(row('Magazin').getByRole('combobox', { name: FIND }), 'independentei');
    await waitFor(() => expect(search.asked.at(-1)).toMatchObject({ near: { latitude: '47.38', longitude: '28.82' } }));

    await userEvent.click(screen.getByRole('button', { name: 'Ștergeți amplasamentul Hala' }));
    await userEvent.type(row('Magazin').getByRole('combobox', { name: FIND }), ' 12');
    await waitFor(() => expect(search.asked.at(-1)).toMatchObject({ query: 'independentei 12', near: null }));
  });

  it('starts a new site in the company’s own country and offers Romania, which the map says it does not cover', async () => {
    const { onSave, save } = open([]);
    await userEvent.click(screen.getByRole('button', { name: SITES.add }));
    await userEvent.type(row('Amplasamentul 1').getByRole('textbox', { name: SITES.name }), 'Depozit Iași');
    const country = row('Depozit Iași').getByRole('combobox', { name: SITES.country });
    expect(country).toHaveTextContent('Republica Moldova');

    await userEvent.click(country);
    await userEvent.click(await screen.findByRole('option', { name: 'România' }));
    expect(await screen.findByText(MAP.outside)).toBeInTheDocument();
    expect(row('Depozit Iași').getByRole('textbox', { name: SITES.coordinates })).toHaveAccessibleDescription(
      SITES.coordinatesHelp,
    );
    await save();
    expect(onSave.mock.calls[0]?.[0].sites).toEqual([expect.objectContaining({ name: 'Depozit Iași', countryCode: 'RO' })]);
  });

  it('takes a site by hand where neither the search nor the map can be reached', async () => {
    map.failed = true;
    search.answer = null;
    open([HALA]);
    expect(screen.getByText(MAP.unreachable)).toBeInTheDocument();
    await userEvent.type(row('Hala').getByRole('combobox', { name: FIND }), 'independentei 12');
    expect(await screen.findByText(SEARCH.byHand)).toBeInTheDocument();
    await userEvent.type(row('Hala').getByRole('textbox', { name: SITES.coordinates }), '47.5, 28.5');
    expect(row('Hala').getByRole('textbox', { name: SITES.coordinates })).toHaveValue('47.5, 28.5');
  });

  it('shows an archived company’s site as it is stored, with no search and no map', () => {
    open([HALA], true);
    expect(row('Hala').getByRole('textbox', { name: SITES.address })).toBeDisabled();
    expect(screen.queryByRole('combobox', { name: FIND })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('pin')).not.toBeInTheDocument();
    expect(screen.queryByText(MAP.loading)).not.toBeInTheDocument();
  });
});
