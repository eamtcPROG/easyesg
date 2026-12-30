import { DISCLOSURE_KIND, type DisclosureAxis, type DisclosureField } from '@easyesg/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import vocabulary from '@easyesg/i18n/catalogues/ro.json';
import { formats } from '@/i18n/formats';
import { API_OUTCOME } from '@/lib/api-outcome';
import ro from '@/messages/ro.json';
import { siteField, siteRow } from '@/test/site-fixture';
import {
  AUTOSAVE_EVENT,
  autosaveReducer,
  initialAutosaveState,
  writeKey,
  type AutosaveEvent,
  type AutosaveState,
  type QueuedWrite,
} from '../../../tools/autosave-state';
import { SITE_ELEMENT } from '../../../tools/site-fields';
import { TYPED_AXIS } from '../../../tools/typed-axis';
import { StepFields } from './step-fields';

/** The wizard's queue, by its own reducer, with nothing sent until a case says so. */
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
  const actions = {
    change: (write: QueuedWrite) => queue.dispatch({ type: AUTOSAVE_EVENT.CHANGED, write }),
    rowRemoved: (removal: { committed: never[]; keys: string[] }) =>
      queue.dispatch({ type: AUTOSAVE_EVENT.ROW_REMOVED, ...removal }),
    retry: () => undefined,
  };
  return {
    useAutosaveActions: () => actions,
    useAutosaveSelector: (select: (state: unknown) => unknown) => select(useSyncExternalStore(subscribe, () => queue.state)),
    useAutosaveNow: () => () => queue.state,
  };
});
vi.mock('../../providers/validation-context', () => ({ useFieldFindings: () => [], useReaderCause: () => null }));
vi.mock('../../shared/entity-field-link', () => ({
  EntityFieldLink: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
vi.mock('@/features/history/components/provider/history-context', () => ({ useHistory: () => null }));
vi.mock('@/client/map/use-map-extent', () => ({
  useMapExtent: () => ({ extent: null, failed: true, reading: false, readAgain: vi.fn() }),
}));
const { removeRow, refresh } = vi.hoisted(() => ({ removeRow: vi.fn(), refresh: vi.fn() }));
vi.mock('../../../actions/actions', () => ({ removeRowAction: removeRow }));
vi.mock('@/features/calculator/actions/actions', () => ({}));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh }),
  Link: ({ children }: { children: React.ReactNode }) => <a href="#link">{children}</a>,
}));

const GROUP = ro.organization.wizard.group;
const SITE = GROUP.removal.site;

const LABELS: Record<string, string> = {
  [SITE_ELEMENT.ADDRESS]: 'Adresa amplasamentului',
  [SITE_ELEMENT.POSTAL_CODE]: 'Codul poștal',
  [SITE_ELEMENT.CITY]: 'Localitatea',
  [SITE_ELEMENT.COUNTRY]: 'Țara',
  [SITE_ELEMENT.COORDINATES]: 'Coordonatele GPS',
};
const siteAt = (ordinal: number, answers: Parameters<typeof siteRow>[0] = {}): readonly DisclosureField[] =>
  siteRow(answers, { ordinal }).map((field) => ({ ...field, label: LABELS[field.elementKey] ?? null }));

const WASTE = 'TypeOfWasteAxis';
const wasteAxis: DisclosureAxis = {
  key: WASTE,
  label: null,
  memberLanguage: 'en',
  members: [
    { value: 'waste:paper', code: '20 01 01', label: 'paper and cardboard', hazardous: false },
    { value: 'waste:glass', code: '20 01 02', label: 'glass', hazardous: false },
  ],
} as unknown as DisclosureAxis;
const wasteField = (dimensionKey: string, valueText: string | null = null): DisclosureField =>
  siteField({ elementKey: 'WasteNote', label: 'Notă', axes: [WASTE], dimensionKey, valueText });

const setUp = (input: {
  readonly fields: readonly DisclosureField[];
  readonly axes?: readonly DisclosureAxis[];
  readonly readOnly?: boolean;
}) => {
  const drawn = (fields: readonly DisclosureField[]) => (
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider
        locale="ro"
        timeZone="Europe/Chisinau"
        formats={formats}
        messages={{ organization: ro.organization, derivationInputNames: vocabulary.core.export.document.inputs, history: ro.history, vocabulary: vocabulary.vocabulary, validation: vocabulary.validation }}
      >
        <StepFields
          fields={fields}
          axes={input.axes ?? []}
          targets={[]}
          derivationInputs={[]}
          priorValues={new Map()}
          readOnly={input.readOnly ?? false}
          scope={{ accountId: 'a1', reportId: 'r1' }}
          entityId="e1"
        />
      </NextIntlClientProvider>
    </QueryClientProvider>
  );
  const view = render(drawn(input.fields));
  return { readAgain: (fields: readonly DisclosureField[]) => view.rerender(drawn(fields)) };
};

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const removeButtons = () => screen.queryAllByRole('button', { name: /^Eliminați: / }).map((button) => button.getAttribute('aria-label'));
/** The sites on the page by their titles, read as text: an open dialogue hides the page from assistive technology. */
const sites = () => screen.queryAllByText(/^Amplasament \d/, { selector: 'legend, legend *' }).map((title) => title.textContent);
const cleared = (field: DisclosureField) => ({ ...field, valueText: null, state: 'ok' });

/** A list's rows and *Remove* (task 313): what goes at once, what is asked first, and what is left. */
describe('removing a row of a list', () => {
  beforeEach(() => {
    queue.state = { ...initialAutosaveState({ online: true }), hydrated: true };
    queue.dispatch = (event) => {
      act(() => {
        if (queue.state !== null) queue.state = autosaveReducer(queue.state, event);
        for (const listener of queue.listeners) listener();
      });
    };
    removeRow.mockReset();
    refresh.mockReset();
  });

  it('takes a site added by mistake away at once, and lands on Add', async () => {
    setUp({ fields: siteAt(0, { CITY: 'Bălți' }) });
    await press(GROUP.addNamed.IdentifierOfSiteTypedAxis);
    expect(sites()).toHaveLength(2);

    await press('Eliminați: Amplasament 2');

    expect(sites()).toEqual(['Amplasament 1 — Bălți']);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(removeRow).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: GROUP.addNamed.IdentifierOfSiteTypedAxis })).toHaveFocus();
  });

  it('asks before a site with answers goes, and numbers the ones left by their place', async () => {
    const [first, second] = [siteAt(0, { CITY: 'Bălți' }), siteAt(1, { CITY: 'Orhei' })];
    setUp({ fields: [...first, ...second] });
    removeRow.mockResolvedValue({ status: API_OUTCOME.Ok, value: { stored: first.map(cleared), recomputed: [] } });

    await press('Eliminați: Amplasament 1 — Bălți');
    const dialogue = screen.getByRole('alertdialog');
    expect(within(dialogue).getByText(SITE.consequence)).toBeInTheDocument();
    expect(sites()).toHaveLength(2);

    await userEvent.click(within(dialogue).getByRole('button', { name: SITE.confirm }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(removeRow).toHaveBeenCalledWith({ reportId: 'r1', row: { axis: TYPED_AXIS.SITE, ordinal: 0 } });
    expect(sites()).toEqual(['Amplasament 1 — Orhei']);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('keeps the site when the reader keeps it', async () => {
    setUp({ fields: siteAt(0, { CITY: 'Bălți' }) });
    await press('Eliminați: Amplasament 1 — Bălți');
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: SITE.cancel }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(sites()).toEqual(['Amplasament 1 — Bălți']);
    expect(removeRow).not.toHaveBeenCalled();
  });

  it('says why the api kept a site, and keeps it', async () => {
    setUp({ fields: siteAt(0, { CITY: 'Bălți' }) });
    removeRow.mockResolvedValue({
      status: API_OUTCOME.Problem,
      problem: { type: 'about:blank', status: 409, title: 'Amplasamentul are facturi', detail: 'Ștergeți-le mai întâi.' },
    });
    await press('Eliminați: Amplasament 1 — Bălți');
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: SITE.confirm }));

    expect(await within(screen.getByRole('alertdialog')).findByText('Amplasamentul are facturi')).toBeInTheDocument();
    expect(sites()).toEqual(['Amplasament 1 — Bălți']);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('leaves one blank site where the only one is removed, holding nothing of it', async () => {
    const only = siteAt(0, { CITY: 'Bălți', ADDRESS: 'Strada Independenței 12' });
    const { readAgain } = setUp({ fields: only });
    removeRow.mockResolvedValue({ status: API_OUTCOME.Ok, value: { stored: only.map(cleared), recomputed: [] } });
    await press('Eliminați: Amplasament 1 — Strada Independenței 12');
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: SITE.confirm }));

    await waitFor(() => expect(sites()).toEqual(['Amplasament 1']));
    expect(screen.getByRole('textbox', { name: 'Localitatea' })).toHaveValue('');
    // An empty list has nothing to take away.
    expect(removeButtons()).toEqual([]);

    readAgain(siteAt(0));
    expect(sites()).toEqual(['Amplasament 1']);
    expect(removeButtons()).toEqual([]);
  });

  it('leaves nothing typed in the removed row behind, a figure that was never sent among it', async () => {
    const row = [
      siteField({ elementKey: 'SiteNote', label: 'Notă', valueText: 'aproape de lac' }),
      siteField({ elementKey: 'SiteArea', label: 'Suprafață', kind: DISCLOSURE_KIND.NUMERIC }),
    ];
    setUp({ fields: row });
    removeRow.mockResolvedValue({ status: API_OUTCOME.Ok, value: { stored: row.map(cleared), recomputed: [] } });
    await userEvent.type(screen.getByRole('textbox', { name: 'Suprafață' }), 'doisprezece');
    await userEvent.tab();
    expect(screen.getByRole('textbox', { name: 'Suprafață' })).toHaveValue('doisprezece');

    await press('Eliminați: Amplasament 1');
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: SITE.confirm }));

    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Notă' })).toHaveValue(''));
    expect(screen.getByRole('textbox', { name: 'Suprafață' })).toHaveValue('');
  });

  it('offers nothing on a list’s one empty row', () => {
    setUp({ fields: siteAt(0) });
    expect(removeButtons()).toEqual([]);
  });

  it('offers nothing on a read-only step', () => {
    setUp({ fields: [...siteAt(0, { CITY: 'Bălți' }), ...siteAt(1, { CITY: 'Orhei' })], readOnly: true });
    expect(removeButtons()).toEqual([]);
  });

  it('takes a kind of waste away by its name, in the language it is written in, and offers it again', async () => {
    const paper = wasteField('waste:paper', 'o notă');
    setUp({ fields: [paper, wasteField('waste:glass', 'alta')], axes: [wasteAxis] });
    removeRow.mockResolvedValue({ status: API_OUTCOME.Ok, value: { stored: [cleared(paper)], recomputed: [] } });

    await press('Eliminați: paper and cardboard');
    const dialogue = screen.getByRole('alertdialog');
    expect(within(dialogue).getByText('paper and cardboard')).toHaveAttribute('lang', 'en');
    await userEvent.click(within(dialogue).getByRole('button', { name: GROUP.removal.row.confirm }));

    await waitFor(() => expect(removeButtons()).toEqual(['Eliminați: glass']));
    expect(removeRow).toHaveBeenCalledWith({ reportId: 'r1', row: { axis: WASTE, member: 'waste:paper' } });

    await press(GROUP.addRow);
    await userEvent.click(screen.getByRole('combobox'));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([expect.stringContaining('paper and cardboard')]);
  });

  it('asks about an added site once something is typed into it, and waits for that answer first', async () => {
    setUp({ fields: siteAt(0, { CITY: 'Bălți' }) });
    await press(GROUP.addNamed.IdentifierOfSiteTypedAxis);
    const added = screen.getAllByRole('textbox', { name: 'Localitatea' })[1];
    if (added === undefined) throw new Error('no second site');
    await userEvent.type(added, 'Orhei');
    await userEvent.tab();
    removeRow.mockResolvedValue({ status: API_OUTCOME.Ok, value: { stored: [], recomputed: [] } });

    await press('Eliminați: Amplasament 2 — Orhei');
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: SITE.confirm }));
    expect(removeRow).not.toHaveBeenCalled();

    // The answer arrives.
    const key = writeKey({ elementKey: SITE_ELEMENT.CITY, ordinal: 1 });
    const pending = queue.state?.pending[key];
    if (pending === undefined) throw new Error('nothing was queued');
    queue.dispatch({ type: AUTOSAVE_EVENT.FLUSH_STARTED, sent: { [key]: pending.sequence } });
    queue.dispatch({ type: AUTOSAVE_EVENT.FLUSH_SUCCEEDED, committed: [], lines: [], refused: [] });

    await waitFor(() => expect(removeRow).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(sites()).toEqual(['Amplasament 1 — Bălți']));
  });

  it('asks about a site the reader was still typing in, the press leaving the field only once it is released', async () => {
    setUp({ fields: siteAt(0, { CITY: 'Bălți' }) });
    await press(GROUP.addNamed.IdentifierOfSiteTypedAxis);
    const added = screen.getAllByRole('textbox', { name: 'Localitatea' })[1];
    if (added === undefined) throw new Error('no second site');
    const user = userEvent.setup();
    await user.type(added, 'Orhei');
    const target = screen.getByRole('button', { name: 'Eliminați: Amplasament 2' });

    // Leaving the field here would draw what is still missing above the button, and take it from under the pointer.
    await user.pointer({ keys: '[MouseLeft>]', target });
    expect(added).toHaveFocus();
    await user.pointer({ keys: '[/MouseLeft]', target });

    expect(within(screen.getByRole('alertdialog')).getByText('Amplasament 2 — Orhei')).toBeInTheDocument();
    expect(queue.state?.pending[writeKey({ elementKey: SITE_ELEMENT.CITY, ordinal: 1 })]).toBeDefined();
  });

  it('adds a site from a field still being typed in, and keeps what was typed', async () => {
    setUp({ fields: siteAt(0) });
    const user = userEvent.setup();
    const city = screen.getByRole('textbox', { name: 'Localitatea' });
    await user.type(city, 'Orhei');
    const target = screen.getByRole('button', { name: GROUP.addNamed.IdentifierOfSiteTypedAxis });

    await user.pointer({ keys: '[MouseLeft>]', target });
    expect(city).toHaveFocus();
    await user.pointer({ keys: '[/MouseLeft]', target });

    expect(sites()).toEqual(['Amplasament 1 — Orhei', 'Amplasament 2']);
  });
});
