import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { DataSubjectRequestRecord, ListResult } from '@easyesg/contracts';
import type { SearchChange } from '~/shared/search-change';
import { addressAfter } from '~/test/address-after';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import type { SupportRequestsSearch } from '../../../tools/support-requests-search';
import { DataRequestsSection } from './data-requests-section';

/**
 * A-22's *Data requests* over a mocked wire (task 196; `design_spec.md` §5.2 A-22). Under test is what a gate cannot see:
 * each record's days printed as the days they are, *late* with the day it was due, the data under the kind's words with
 * what an erasure kept, a replaced record marked and offering nothing, the correcting one naming which; the correction
 * opening on its record and returning the list to its first page; the one empty state; and the api's 403.
 */
const mocks = vi.hoisted(() => ({ read: vi.fn(), form: vi.fn() }));

vi.mock('../../../queries/data-subject-requests', () => ({
  dataSubjectRequestsQuery: () => ({ queryKey: ['admin', 'data-subject-requests'], queryFn: mocks.read }),
}));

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

const ZONE = 'Europe/Chisinau';
const day = (date: string) => ({ date, timezone: ZONE });
const REPLACED: DataSubjectRequestRecord = {
  id: 'a1',
  reference: 'SR-000041',
  kind: 'access',
  receivedOn: day('2026-10-01'),
  dueOn: day('2026-10-31'),
  fulfilledOn: day('2026-10-20'),
  late: false,
  categories: ['profile', 'sessions'],
  retained: [],
  recordedAt: Date.UTC(2026, 9, 20, 9),
  corrects: null,
  replacedAt: Date.UTC(2026, 11, 14, 8),
};
const STANDING: DataSubjectRequestRecord = {
  id: 'b2',
  reference: 'SR-000042',
  kind: 'erasure',
  receivedOn: day('2026-11-02'),
  dueOn: day('2026-12-02'),
  fulfilledOn: day('2026-12-14'),
  late: true,
  categories: [],
  retained: ['support_requests', 'fiscal_records'],
  recordedAt: Date.UTC(2026, 11, 14, 8),
  corrects: { id: 'a1', reference: 'SR-000041', recordedAt: REPLACED.recordedAt },
  replacedAt: null,
};

const page = (items: readonly DataSubjectRequestRecord[]): ListResult<DataSubjectRequestRecord> => ({
  items: [...items],
  total: items.length,
  totalpages: 1,
  unfiltered: items.length,
});

const renderSection = (search: SupportRequestsSearch = { view: 'data' }) => {
  const onSearchChange = vi.fn<SearchChange<SupportRequestsSearch>>();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </IntlProvider>
  );
  render(<DataRequestsSection search={search} onSearchChange={onSearchChange} />, { wrapper });
  return () => addressAfter({ from: search, asked: onSearchChange });
};

const words = ro.platform.dataRequests;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.read.mockResolvedValue({ status: 'ok', value: page([STANDING, REPLACED]), messages: [] });
});

describe('A-22, data requests (task 196)', () => {
  it('lists what was done for each request, its days and whether it was late', async () => {
    renderSection();
    const table = await screen.findByRole('table', { name: words.caption });
    const [standing, replaced] = within(table).getAllByRole('row').slice(1);

    expect(within(standing).getByText(words.kinds.erasure)).toBeTruthy();
    expect(within(standing).getByText('2 nov. 2026')).toBeTruthy();
    expect(within(standing).getByText('14 dec. 2026')).toBeTruthy();
    expect(within(standing).getByText(words.late)).toBeTruthy();
    expect(within(standing).getByText('Termen: 2 dec. 2026')).toBeTruthy();
    expect(within(standing).getByText(words.nothing)).toBeTruthy();
    expect(within(standing).getByText(words.kept)).toBeTruthy();
    expect(within(standing).getByText('Cererile către suport și Documentele fiscale')).toBeTruthy();

    expect(within(replaced).getByText('Profilul contului și Sesiunile de conectare')).toBeTruthy();
    expect(within(replaced).queryByText(words.late)).toBeNull();
    expect(within(replaced).queryByText(words.kept)).toBeNull();
  });

  it('marks a replaced record and offers it nothing, and says which record another corrects', async () => {
    renderSection();
    const table = await screen.findByRole('table', { name: words.caption });
    const [standing, replaced] = within(table).getAllByRole('row').slice(1);

    expect(within(replaced).getByText(words.replaced)).toBeTruthy();
    expect(within(replaced).queryByRole('button')).toBeNull();
    expect(within(standing).queryByText(words.replaced)).toBeNull();
    expect(within(standing).getByText(/^Corectează înregistrarea SR-000041 din 20 oct\. 2026/u)).toBeTruthy();
  });

  it('corrects a standing record, then returns the list to its first page', async () => {
    const address = renderSection({ view: 'data', page: 3, onpage: 50 });
    await userEvent.click(await screen.findByRole('button', { name: /^Corectați înregistrarea SR-000042 din/u }));
    expect(mocks.form).toHaveBeenLastCalledWith({ kind: 'record', record: STANDING });

    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'recorded' }));
    expect(address()).toEqual({ view: 'data', onpage: 50 });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says where a request is recorded from while none is', async () => {
    mocks.read.mockResolvedValue({ status: 'ok', value: page([]), messages: [] });
    renderSection();
    expect(await screen.findByText(words.empty.title)).toBeTruthy();
    expect(screen.getByText(words.empty.body)).toBeTruthy();
  });

  it('draws the permission state from the api’s 403', async () => {
    mocks.read.mockResolvedValue({
      status: 'problem',
      problem: { type: 'https://easyesg.md/problems/insufficient-role', title: 'x', status: 403 },
    });
    renderSection();
    expect(await screen.findByText(words.forbidden.title)).toBeTruthy();
  });
});
