import { DISCLOSURE_STATE, type DisclosureField, type DisclosureValueWrite } from '@easyesg/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import vocabulary from '@easyesg/i18n/catalogues/ro.json';
import { HISTORY_SUBJECT } from '@/client/history/history-subject';
import { formats } from '@/i18n/formats';
import type { SiteOnMap } from '@/features/location/components/map/site-on-map';
import type { PinMove } from '@/features/location/components/map/use-pin-move';
import ro from '@/messages/ro.json';
import { BALTI_BUILDING, siteRow } from '@/test/site-fixture';
import {
  AUTOSAVE_EVENT,
  autosaveReducer,
  initialAutosaveState,
  writeKey,
  type AutosaveEvent,
  type AutosaveState,
  type QueuedWrite,
} from '../../../tools/autosave-state';
import type { PriorValue } from '../../../tools/comparatives';
import { SITE_ELEMENT, siteFieldsOf, type SiteFields } from '../../../tools/site-fields';
import { TYPED_AXIS } from '../../../tools/typed-axis';
import { SiteCard } from './site-card';

/** The wizard's queue, by its own reducer, with nothing sent anywhere. */
interface Queue {
  state: AutosaveState | null;
  readonly listeners: Set<() => void>;
  dispatch: (event: AutosaveEvent) => void;
}
const queue = vi.hoisted((): Queue => ({ state: null, listeners: new Set(), dispatch: () => undefined }));
vi.mock('../../providers/autosave-context', async () => {
  const { useSyncExternalStore } = await import('react');
  const subscribe = (listener: () => void) => {
    queue.listeners.add(listener);
    return () => queue.listeners.delete(listener);
  };
  const actions = { change: (write: QueuedWrite) => queue.dispatch({ type: AUTOSAVE_EVENT.CHANGED, write }) };
  return {
    useAutosaveActions: () => actions,
    useAutosaveSelector: (select: (state: unknown) => unknown) => {
      const state = useSyncExternalStore(subscribe, () => queue.state);
      return select(state);
    },
    useAutosaveNow: () => () => queue.state,
  };
});
vi.mock('../../providers/validation-context', () => ({ useFieldFindings: () => [] }));
vi.mock('../../shared/entity-field-link', () => ({
  EntityFieldLink: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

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
const history = vi.hoisted(() => ({ open: vi.fn(), readable: true }));
vi.mock('@/features/history/components/provider/history-context', () => ({
  useHistory: () => (history.readable ? { open: history.open } : null),
}));
const search = vi.hoisted(() => ({ asked: [] as unknown[], answer: [] as unknown[] | null }));
vi.mock('@/client/addresses/search-addresses', () => ({
  searchAddresses: (input: { query: string; near: unknown }) => {
    search.asked.push(input);
    return Promise.resolve(search.answer);
  },
}));

const WIZARD = ro.organization.wizard;
const SITE = WIZARD.site;
const MAP = ro.organization.location.map;
const FIELD = WIZARD.field;

const LABELS: Record<string, string> = {
  [SITE_ELEMENT.ADDRESS]: 'Adresa amplasamentului',
  [SITE_ELEMENT.POSTAL_CODE]: 'Codul poștal',
  [SITE_ELEMENT.CITY]: 'Localitatea',
  [SITE_ELEMENT.COUNTRY]: 'Țara',
  [SITE_ELEMENT.COORDINATES]: 'Coordonatele GPS',
};
const siteOf = (...row: Parameters<typeof siteRow>): SiteFields => {
  const fields = siteRow(...row).map((field) => ({ ...field, label: LABELS[field.elementKey] ?? null }));
  const site = siteFieldsOf({ axis: TYPED_AXIS.SITE, fields });
  if (site === null) throw new Error('not a site');
  return site;
};

const setUp = (input: {
  readonly site: SiteFields;
  readonly others?: readonly DisclosureField[];
  readonly prior?: Readonly<Record<string, string>>;
}) => {
  const { site, others = [], prior = {} } = input;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider
        locale="ro"
        timeZone="Europe/Chisinau"
        formats={formats}
        messages={{ organization: ro.organization, history: ro.history, vocabulary: vocabulary.vocabulary, validation: vocabulary.validation }}
      >
        <SiteCard
          reportId="r1"
          entityId="e1"
          site={site}
          places={[...others, site.coordinates]}
          position={others.length + 1}
          priorValues={
            new Map(
              Object.entries(prior).map(([elementKey, valueText]) => [
                writeKey({ elementKey }),
                { valueText, valueNumeric: null, valueBoolean: null, valueDate: null } as unknown as PriorValue,
              ]),
            )
          }
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
};

const state = () => queue.state as AutosaveState;
const written = () =>
  Object.fromEntries(
    Object.values(state().pending).map(({ write }) => {
      const { elementKey, valueText } = write as DisclosureValueWrite;
      return [elementKey, valueText ?? null];
    }),
  );
const box = (label: string) => screen.getByRole('textbox', { name: label });
const pin = () => screen.findByLabelText('pin');

/** One of B1's sites (task 292; UC-19, UC-31): found by its address, placed on a map, and answered by hand all the same. */
describe('SiteCard', () => {
  beforeEach(() => {
    queue.state = initialAutosaveState({ online: true });
    queue.dispatch = (event) => {
      act(() => {
        queue.state = autosaveReducer(state(), event);
        for (const listener of [...queue.listeners]) listener();
      });
    };
    map.failed = false;
    history.readable = true;
    history.open.mockClear();
    search.asked = [];
    search.answer = [BALTI_BUILDING];
    // jsdom has no layout to scroll an open list in.
    Element.prototype.scrollIntoView = vi.fn();
    Element.prototype.hasPointerCapture = () => false;
  });

  it('fills its five fields and its pin from the address chosen', async () => {
    setUp({ site: siteOf() });
    expect(await pin()).toHaveTextContent('lângă nimic');
    await userEvent.type(screen.getByRole('combobox', { name: SITE.search.label }), 'independentei 12 balti');
    await userEvent.click(await screen.findByRole('option', { name: /Independenței 12/u }));

    expect(written()).toEqual({
      [SITE_ELEMENT.ADDRESS]: 'Strada Independenței 12',
      [SITE_ELEMENT.POSTAL_CODE]: 'MD-3100',
      [SITE_ELEMENT.CITY]: 'Bălți',
      [SITE_ELEMENT.COUNTRY]: 'country:MD',
      [SITE_ELEMENT.COORDINATES]: '47.7612, 27.9289',
    });
    expect(box('Adresa amplasamentului')).toHaveValue('Strada Independenței 12');
    expect(box('Coordonatele GPS')).toHaveValue('47.7612, 27.9289');
    expect(await pin()).toHaveTextContent('47.7612 27.9289');
    expect(screen.getByRole('group', { name: 'Amplasament 1 — Strada Independenței 12' })).toBeInTheDocument();
  });

  it('writes the coordinates alone from a place pressed on the map', async () => {
    setUp({ site: siteOf({ ADDRESS: 'Strada Gării 8', CITY: 'Orhei' }) });
    await userEvent.click(await screen.findByRole('button', { name: 'apasă harta' }));
    expect(written()).toEqual({ [SITE_ELEMENT.COORDINATES]: '47.1, 28.1' });
    expect(box('Coordonatele GPS')).toHaveValue('47.1, 28.1');
    expect(box('Coordonatele GPS')).toHaveAccessibleDescription(SITE.coordinatesFromPin);
  });

  it('takes a moved pin back, and titles its map by the site and its address', async () => {
    setUp({ site: siteOf({ ADDRESS: 'Strada Gării 8', CITY: 'Orhei', COORDINATES: '47.380000, 28.820000' }) });
    expect(await screen.findByLabelText('hartă')).toHaveTextContent('Amplasament 1 — Strada Gării 8 · Strada Gării 8, Orhei');
    await userEvent.click(screen.getByRole('button', { name: 'apasă harta' }));
    expect(box('Coordonatele GPS')).toHaveValue('47.1, 28.1');
    await userEvent.click(screen.getByRole('button', { name: 'anulează' }));
    expect(box('Coordonatele GPS')).toHaveValue('47.38, 28.82');
    expect(screen.queryByRole('button', { name: 'anulează' })).not.toBeInTheDocument();
  });

  it('moves the pin to coordinates typed by hand', async () => {
    setUp({ site: siteOf() });
    await userEvent.type(box('Coordonatele GPS'), '47.5, 28.5');
    await userEvent.tab();
    expect(await pin()).toHaveTextContent('47.5 28.5');
  });

  it('looks for an address, and opens its map, around the site answered before it', async () => {
    const [before] = [siteOf({ COORDINATES: '47.761200, 27.928900' }).coordinates];
    setUp({ site: siteOf({}, { ordinal: 1 }), others: [before] });
    expect(await pin()).toHaveTextContent('lângă 47.7612');
    await userEvent.type(screen.getByRole('combobox', { name: SITE.search.label }), 'independentei');
    await waitFor(() => expect(search.asked.at(-1)).toMatchObject({ near: { latitude: '47.7612', longitude: '27.9289' } }));
  });

  it('is answered by hand where neither the search nor the map can be reached', async () => {
    map.failed = true;
    search.answer = null;
    setUp({ site: siteOf() });
    expect(screen.getByText(MAP.unreachable)).toBeInTheDocument();
    await userEvent.type(screen.getByRole('combobox', { name: SITE.search.label }), 'independentei 12');
    expect(await screen.findByText(ro.organization.location.search.byHand)).toBeInTheDocument();

    await userEvent.type(box('Adresa amplasamentului'), 'Strada Independenței 12');
    await userEvent.type(box('Localitatea'), 'Bălți');
    await userEvent.tab();
    expect(written()).toEqual({ [SITE_ELEMENT.ADDRESS]: 'Strada Independenței 12', [SITE_ELEMENT.CITY]: 'Bălți' });
    expect(box('Coordonatele GPS')).not.toHaveAccessibleDescription(SITE.coordinatesFromPin);
  });

  it('says once where the answers came from, and beside each once they differ', async () => {
    const site = siteOf({ ADDRESS: 'Strada Gării 8', CITY: 'Orhei', COUNTRY: 'country:MD' });
    const given = (field: DisclosureField): DisclosureField => ({ ...field, fromRecord: true });
    setUp({ site: { ...site, address: given(site.address), city: given(site.city), country: given(site.country) } });
    expect(screen.getAllByText(FIELD.fromRecord)).toHaveLength(1);
    expect(screen.getByRole('link', { name: FIELD.editRecord })).toBeInTheDocument();

    await userEvent.clear(box('Localitatea'));
    await userEvent.type(box('Localitatea'), 'Bălți');
    await userEvent.tab();
    expect(screen.getAllByText(FIELD.fromRecord)).toHaveLength(2);
    expect(within(screen.getByRole('group', { name: 'Localitatea' })).queryByText(FIELD.fromRecord)).not.toBeInTheDocument();
    // The way to the record is the card's, said once however many of the five still come from it.
    expect(screen.getAllByRole('link', { name: FIELD.editRecord })).toHaveLength(1);
  });

  it('declares one of its fields not available, asking which and why', async () => {
    setUp({ site: siteOf({ CITY: 'Orhei' }) });
    await userEvent.click(screen.getByRole('button', { name: SITE.declare }));
    const confirm = screen.getByRole('button', { name: FIELD.notAvailable.confirm });
    await userEvent.type(screen.getByRole('textbox', { name: FIELD.notAvailable.reason }), 'Satul nu are cod');
    expect(confirm).toBeDisabled();

    await userEvent.click(screen.getByRole('combobox', { name: SITE.declaredField }));
    await userEvent.click(await screen.findByRole('option', { name: 'Codul poștal' }));
    await userEvent.click(confirm);
    expect(Object.values(state().pending).map(({ write }) => write)).toEqual([
      expect.objectContaining({
        elementKey: SITE_ELEMENT.POSTAL_CODE,
        state: DISCLOSURE_STATE.NOT_AVAILABLE,
        notAvailableReason: 'Satul nu are cod',
      }),
    ]);
    const field = screen.getByRole('group', { name: 'Codul poștal' });
    expect(field).toHaveTextContent('Satul nu are cod');
    await userEvent.click(within(field).getByRole('button', { name: FIELD.notAvailable.resume }));
    expect(field).not.toHaveTextContent('Satul nu are cod');
  });

  it('says last year’s site was the same, or offers what is still empty of it', async () => {
    const prior = { [SITE_ELEMENT.ADDRESS]: 'Strada Gării 8', [SITE_ELEMENT.CITY]: 'Orhei' };
    setUp({ site: siteOf({ CITY: 'Orhei' }), prior });
    expect(screen.queryByText(SITE.sameAsLastYear)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: FIELD.carryForward }));
    expect(written()).toEqual({ [SITE_ELEMENT.ADDRESS]: 'Strada Gării 8' });
    expect(screen.getByText(SITE.sameAsLastYear)).toBeInTheDocument();
  });

  it('leads to the history of each field that changed, for a reader who may read it', async () => {
    const site = siteOf({ ADDRESS: 'Strada Gării 8', CITY: 'Orhei' });
    setUp({ site: { ...site, address: { ...site.address, changeCount: 2 }, city: { ...site.city, changeCount: 1 } } });
    const changed = screen.getByText(/2 câmpuri/u);
    await userEvent.click(changed);
    const links = screen.getAllByRole('button', { name: /istoric/u });
    expect(links).toHaveLength(2);
    await userEvent.click(links[1]);
    expect(history.open).toHaveBeenCalledExactlyOnceWith({
      naming: 'Localitatea',
      subject: {
        kind: HISTORY_SUBJECT.VALUE,
        reportId: 'r1',
        elementKey: SITE_ELEMENT.CITY,
        dimensionKey: site.city.dimensionKey,
        ordinal: site.city.ordinal,
      },
    });
  });
});
