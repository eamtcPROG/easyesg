import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { ADMIN_PERMISSION, type HelpSearchConsole } from '@easyesg/contracts';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { HelpSearchesSection } from './help-searches-section';

/**
 * A-23's section over a mocked wire (task 232; `architecture.md` §12.5.6's task-232 row (4)). Under test is what a gate
 * cannot see: both lists in the api's order with their counts, the chips shown with the words each was chosen from, a
 * listed search already shown said to be so rather than offered again, *Show to readers* and *Remove* drawn only for an
 * operator who may publish, the dialogue starting from the recorded words and sending what the operator wrote, and the
 * api's 403 as the permission state.
 */
const mocks = vi.hoisted(() => ({ read: vi.fn(), choose: vi.fn(), remove: vi.fn(), session: vi.fn() }));

vi.mock('../../../queries/help-searches', () => ({
  HELP_SEARCHES_QUERY_KEY: ['admin', 'help-searches'],
  helpSearchesQuery: (locale: string) => ({ queryKey: ['admin', 'help-searches', locale], queryFn: mocks.read }),
  chooseHelpSearchChip: mocks.choose,
  removeHelpSearchChip: mocks.remove,
}));

vi.mock('~/realm/queries/session', () => ({
  adminSessionQuery: { queryKey: ['admin-session'], queryFn: mocks.session },
}));

const AT = Date.UTC(2026, 11, 1, 9, 30);
const SEARCHES: HelpSearchConsole = {
  locale: 'ro',
  from: '2026-11-02',
  to: '2026-12-01',
  frequent: [
    { words: 'scope 2', searches: 14, latestMatched: 3, lastSearchedAt: AT },
    { words: 'factura energie', searches: 6, latestMatched: 0, lastSearchedAt: AT },
  ],
  unanswered: [{ words: 'factura energie', times: 8, reports: 2, lastSearchedAt: AT }],
  chips: [{ id: 'chip-1', locale: 'ro', words: 'scope 2', label: 'Ce este scope 2', chosenAt: AT }],
};

const asOperator = (permissions: readonly string[]) =>
  mocks.session.mockResolvedValue({ email: 'ops@easyesg.md', role: 'platform_administrator', permissions });

const renderSection = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </IntlProvider>
  );
  return render(<HelpSearchesSection search={{}} onSearchChange={() => undefined} />, { wrapper });
};

const words = ro.platform.helpSearches;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.read.mockResolvedValue({ status: 'ok', value: SEARCHES, messages: [] });
});

describe('A-23, what readers search for (task 232)', () => {
  it('lists the frequent and the unanswered in the api’s order with their counts, and the chips with their words', async () => {
    asOperator([ADMIN_PERMISSION.CONTENT_EDIT]);
    renderSection();

    const frequent = await screen.findByRole('region', { name: words.frequent.title });
    const rows = within(frequent).getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell').slice(0, 3).map((cell) => cell.textContent))).toEqual([
      ['scope 2', '14', '3'],
      ['factura energie', '6', '0'],
    ]);
    const unanswered = screen.getByRole('region', { name: words.unanswered.title });
    expect(within(unanswered).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell').slice(0, 3).map((cell) => cell.textContent))).toEqual([
      ['factura energie', '8', '2'],
    ]);
    const chips = screen.getByRole('region', { name: words.chips.title });
    expect(within(chips).getByText('Ce este scope 2')).toBeTruthy();
    expect(within(chips).getByText(/Din căutarea „scope 2”/)).toBeTruthy();
  });

  it('offers an author neither *Show to readers* nor *Remove*, and says a shown search is shown', async () => {
    asOperator([ADMIN_PERMISSION.CONTENT_EDIT]);
    renderSection();

    const frequent = await screen.findByRole('region', { name: words.frequent.title });
    expect(within(frequent).getByText(words.lists.shown)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Arătați cititorilor/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Eliminați/ })).toBeNull();
  });

  it('lets a publisher write a chip from the recorded words, and remove one', async () => {
    asOperator([ADMIN_PERMISSION.CONTENT_EDIT, ADMIN_PERMISSION.CONTENT_PUBLISH]);
    mocks.choose.mockResolvedValue({ status: 'ok', value: SEARCHES.chips[0], messages: [] });
    mocks.remove.mockResolvedValue({ status: 'ok', value: undefined, messages: [] });
    renderSection();

    // Shown already in the frequent list, offered in the unanswered one.
    const unanswered = await screen.findByRole('region', { name: words.unanswered.title });
    await userEvent.click(await within(unanswered).findByRole('button', { name: 'Arătați cititorilor „factura energie”' }));
    const dialog = await screen.findByRole('dialog', { name: words.choose.title });
    const field = within(dialog).getByRole('textbox', { name: words.choose.label });
    expect(field).toHaveProperty('value', 'factura energie');
    await userEvent.clear(field);
    await userEvent.type(field, 'Factura de energie');
    await userEvent.click(within(dialog).getByRole('button', { name: words.choose.save }));
    expect(mocks.choose.mock.calls[0]?.[0]).toEqual({ locale: 'ro', words: 'factura energie', label: 'Factura de energie' });

    await userEvent.click(screen.getByRole('button', { name: 'Eliminați „Ce este scope 2”' }));
    expect(mocks.remove.mock.calls[0]?.[0]).toBe('chip-1');
  });

  it('draws the permission state from the api’s 403', async () => {
    asOperator([]);
    mocks.read.mockResolvedValue({
      status: 'problem',
      problem: { type: 'https://easyesg.md/problems/insufficient-role', title: 'x', status: 403 },
    });
    renderSection();
    expect(await screen.findByText(words.forbidden.title)).toBeTruthy();
  });
});
