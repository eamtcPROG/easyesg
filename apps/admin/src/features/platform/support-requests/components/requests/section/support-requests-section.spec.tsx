import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { ConsoleSupportRequest, ListResult } from '@easyesg/contracts';
import type { SearchChange } from '~/shared/search-change';
import { addressAfter } from '~/test/address-after';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import type { SupportRequestsSearch } from '../../../tools/support-requests-search';
import { SupportRequestsSection } from './support-requests-section';

/**
 * A-22's section over a mocked wire (task 239; `architecture.md` §12.5.6's task-239 row (5)). Under test is what a gate
 * cannot see: each request's reference, first line, sender and status word in the api's order; every status but the one
 * a request stands at offered as a mark, naming the request; the mark sent with the request's id; a refused mark said
 * above the list; the filter written to the address; the api's 403 as the permission state; and since task 196 a row's
 * ⋯ opening the data-request form on that row's reference, and the list that holds the record opened once it is written;
 * since task 197 the same of the erasure, whose item is the menu's last, and since task 198 of the export, between them.
 */
const mocks = vi.hoisted(() => ({ read: vi.fn(), mark: vi.fn(), form: vi.fn(), erasure: vi.fn(), export: vi.fn() }));

vi.mock('../../../queries/support-requests', () => ({
  SUPPORT_REQUESTS_QUERY_KEY: ['admin', 'support-requests'],
  supportRequestsQuery: () => ({ queryKey: ['admin', 'support-requests'], queryFn: mocks.read }),
  markSupportRequest: mocks.mark,
}));

// The form is proved in its own spec; here, what opens it and what a record written does.
vi.mock('../../shared/data-request-dialog', () => ({
  DataRequestDialog: (props: { subject: unknown; onRecorded: () => void }) => {
    mocks.form(props.subject);
    return (
      <div role="dialog">
        <button type="button" onClick={props.onRecorded}>
          recorded
        </button>
      </div>
    );
  },
}));

vi.mock('../erasure/requester-erasure-dialog', () => ({
  RequesterErasureDialog: (props: { reference: string; onErased: () => void }) => {
    mocks.erasure(props.reference);
    return (
      <div role="dialog">
        <button type="button" onClick={props.onErased}>
          erased
        </button>
      </div>
    );
  },
}));

vi.mock('../export/member-export-dialog', () => ({
  MemberExportDialog: (props: { request: unknown; onExported: () => void }) => {
    mocks.export(props.request);
    return (
      <div role="dialog">
        <button type="button" onClick={props.onExported}>
          exported
        </button>
      </div>
    );
  },
}));

const AT = Date.UTC(2026, 11, 1, 9, 30);
const REQUESTS: readonly ConsoleSupportRequest[] = [
  {
    id: 'a1',
    reference: 'SR-000042',
    title: 'Cum introduc factura de gaz?',
    status: 'open',
    changedAt: AT,
    topic: 'reporting',
    senderName: 'Ana Rusu',
    organizationName: 'Lactis SRL',
    sentAt: AT,
    sentSignedIn: true,
  },
  {
    id: 'b2',
    reference: 'SR-000041',
    title: 'Nu pot exporta',
    status: 'answered',
    changedAt: AT,
    topic: 'exports',
    senderName: 'Ion Vieru',
    organizationName: null,
    sentAt: AT - 3_600_000,
    sentSignedIn: false,
  },
];

const page = (items: readonly ConsoleSupportRequest[]): ListResult<ConsoleSupportRequest> => ({
  items: [...items],
  total: items.length,
  totalpages: 1,
  unfiltered: items.length,
});

const renderSection = (search: SupportRequestsSearch = {}) => {
  const onSearchChange = vi.fn<SearchChange<SupportRequestsSearch>>();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </IntlProvider>
  );
  render(<SupportRequestsSection search={search} onSearchChange={onSearchChange} />, { wrapper });
  return () => addressAfter({ from: search, asked: onSearchChange });
};

const words = ro.platform.supportRequests;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.read.mockResolvedValue({ status: 'ok', value: page(REQUESTS), messages: [] });
});

describe('A-22, support requests (task 239)', () => {
  it('lists each request in the api’s order with its reference, first line, sender and status', async () => {
    renderSection();
    const table = await screen.findByRole('table', { name: words.caption });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('SR-000042')).toBeTruthy();
    expect(within(rows[0]).getByText('Cum introduc factura de gaz?')).toBeTruthy();
    expect(within(rows[0]).getByText('Ana Rusu · Lactis SRL')).toBeTruthy();
    expect(within(rows[0]).getByText(words.statuses.open)).toBeTruthy();
    expect(within(rows[1]).getByText('Ion Vieru · vizitator')).toBeTruthy();
    // The row's marks are the other two, so the status word is the chip's alone.
    expect(within(rows[1]).getByText(words.statuses.answered)).toBeTruthy();
  });

  it('offers every other status as a mark and sends the one pressed with the request’s id', async () => {
    mocks.mark.mockResolvedValue({ status: 'ok', value: undefined, messages: [] });
    renderSection();

    await screen.findByRole('table', { name: words.caption });
    expect(screen.queryByRole('button', { name: 'Redeschideți cererea SR-000042' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Închideți cererea SR-000042' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Marcați cererea SR-000041 ca având răspuns' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Marcați cererea SR-000042 ca având răspuns' }));
    expect(mocks.mark.mock.calls[0]?.[0]).toEqual({ id: 'a1', status: 'answered' });
  });

  it('says a refused mark above the list', async () => {
    mocks.mark.mockResolvedValue({
      status: 'problem',
      problem: { type: 'https://easyesg.md/problems/conflict', status: 409 },
    });
    renderSection();

    await userEvent.click(await screen.findByRole('button', { name: 'Închideți cererea SR-000041' }));
    expect(await screen.findByText(words.markProblem.title)).toBeTruthy();
  });

  it('writes the status chosen to the address, starting at the first page', async () => {
    const address = renderSection({ page: 3 });
    const filter = await screen.findByRole('radiogroup', { name: words.filter });
    await userEvent.click(within(filter).getByRole('radio', { name: words.statuses.closed }));
    expect(address()).toEqual({ status: 'closed' });
  });

  it('tells a status that matched nothing from a list nothing has reached', async () => {
    mocks.read.mockResolvedValue({
      status: 'ok',
      value: { items: [], total: 0, totalpages: 0, unfiltered: 4 },
      messages: [],
    });
    renderSection({ status: 'closed' });
    expect(await screen.findByText(words.empty.filtered.title)).toBeTruthy();
  });

  it('draws the permission state from the api’s 403', async () => {
    mocks.read.mockResolvedValue({
      status: 'problem',
      problem: { type: 'https://easyesg.md/problems/insufficient-role', title: 'x', status: 403 },
    });
    renderSection();
    expect(await screen.findByText(words.forbidden.title)).toBeTruthy();
  });

  it('records a row’s data-subject request from its menu, then opens the list that holds it', async () => {
    const address = renderSection({ status: 'open', page: 2, onpage: 50 });
    await userEvent.click(await screen.findByRole('button', { name: 'Mai multe acțiuni pentru SR-000041' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: words.recordData }));

    expect(mocks.form).toHaveBeenLastCalledWith({ kind: 'ticket', reference: 'SR-000041' });
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'recorded' }));
    expect(address()).toEqual({ view: 'data', onpage: 50 });
  });

  it('opens the erasure on that row’s reference, and the same list once the data is erased', async () => {
    const address = renderSection({ status: 'open' });
    await userEvent.click(await screen.findByRole('button', { name: 'Mai multe acțiuni pentru SR-000042' }));
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual([words.recordData, words.exportData, words.eraseData]);
    await userEvent.click(items[2]);

    expect(mocks.erasure).toHaveBeenLastCalledWith('SR-000042');
    expect(mocks.form).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'erased' }));
    expect(address()).toEqual({ view: 'data' });
  });

  it('opens the export on that row’s request, how it was sent included, and the same list once the file is made', async () => {
    const address = renderSection({ status: 'answered' });
    await userEvent.click(await screen.findByRole('button', { name: 'Mai multe acțiuni pentru SR-000041' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: words.exportData }));

    expect(mocks.export).toHaveBeenLastCalledWith(REQUESTS[1]);
    expect(mocks.erasure).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'exported' }));
    expect(address()).toEqual({ view: 'data' });
  });
});
