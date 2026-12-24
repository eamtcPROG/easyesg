import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { IntlProvider } from 'use-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { AdoptionMetrics } from '@easyesg/contracts';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import type { MetricsSearch } from '../../tools/metrics-search';
import { MetricsSection } from './metrics-section';

/**
 * A-06's section over a mocked wire (task 69.2). Under test is what the screen must present and a gate cannot see: every
 * figure carries how many organizations it rests on and, below its threshold, the low-confidence chip (FR-83 behaviour
 * 4; A-06's validation behaviour); a figure with no value reads — rather than 0; the funnel keeps the standard's order
 * and names review in words; a rule is named, never by its id; and the api's 403 is the permission state.
 */
const mocks = vi.hoisted(() => ({ read: vi.fn() }));

vi.mock('../../queries/adoption-metrics', () => ({
  adoptionMetricsQuery: (search: unknown) => ({ queryKey: ['admin', 'metrics', search], queryFn: mocks.read }),
  adoptionMetricsExportUrl: () => 'http://localhost:3000/api/v1/admin/metrics/export',
}));

vi.mock('~/shared/console-link', () => ({
  ConsoleLink: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  useLocation: () => ({ href: '/metrics' }),
  useNavigate: () => () => undefined,
}));

const confident = { contributing: 12, lowConfidence: false };
const low = { contributing: 3, lowConfidence: true };
const METRICS: AdoptionMetrics = {
  period: { from: '2026-09-02', to: '2026-11-30' },
  options: { plans: [{ key: 'none', label: 'Fără plan' }], locales: [{ key: 'ro', label: 'Română' }], legalForms: [] },
  completingOrganizations: { value: 12, ...confident },
  exportsByFormat: { pdf: 30, xlsx: 10, ...confident },
  averageCompletionMs: { value: null, ...low },
  exportUsageRate: { value: 0.25, ...confident },
  funnel: [
    { step: 'B1', reached: 20, completed: 18, stalled: 2, medianMs: 1_800_000, supportTickets: 3, ...confident },
    { step: 'review', reached: 12, completed: 11, stalled: 1, medianMs: null, supportTickets: null, ...low },
  ],
  ruleFirings: [{ name: 'Cifra de afaceri — fără răspuns', firings: 42, ...low }],
};

const renderSection = (search: MetricsSearch = {}) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </IntlProvider>
  );
  return render(<MetricsSection search={search} onSearchChange={() => undefined} />, { wrapper });
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('A-06, the adoption metrics (task 69.2)', () => {
  it('marks a figure below its threshold low-confidence, says what each rests on, and draws no value as —', async () => {
    mocks.read.mockResolvedValue({ status: 'ok', value: METRICS, messages: [] });
    renderSection();

    const figures = await screen.findByRole('region', { name: 'Cifrele principale' });
    expect(within(figures).getAllByText('Încredere scăzută')).toHaveLength(1);
    // Romanian counts 2 … 19 in the plural's *few* form, with no « de ».
    expect(within(figures).getAllByText('12 organizații')).toHaveLength(3);
    expect(within(figures).getByText('3 organizații')).toBeTruthy();
    expect(within(figures).getByText('—')).toBeTruthy();
    expect(within(figures).getByText('30 PDF · 10 Excel')).toBeTruthy();
  });

  it('keeps the funnel in the standard’s order and names review in words', async () => {
    mocks.read.mockResolvedValue({ status: 'ok', value: METRICS, messages: [] });
    renderSection();

    const funnel = await screen.findByRole('region', { name: 'Parcursul pe module' });
    const rows = within(funnel).getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell')[0]?.textContent)).toEqual(['B1', 'Verificare → depus']);
    expect(screen.queryByRole('region', { name: 'Regulile declanșate cel mai des' })).toBeNull();
  });

  it('draws the rule firings in the funnel’s place, naming a rule rather than its id, and keeps the filters in each tab', async () => {
    mocks.read.mockResolvedValue({ status: 'ok', value: METRICS, messages: [] });
    renderSection({ view: 'rules', plan: 'none' });

    const rules = await screen.findByRole('region', { name: 'Regulile declanșate cel mai des' });
    expect(screen.queryByRole('region', { name: 'Parcursul pe module' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Parcursul pe module' }).getAttribute('href')).toBe('/metrics?plan=none');
    expect(screen.getByRole('link', { name: 'Regulile declanșate' }).getAttribute('href')).toBe('/metrics?view=rules&plan=none');
    expect(within(rules).getByText('Cifra de afaceri — fără răspuns')).toBeTruthy();
  });

  it('offers the export of the view as a link', async () => {
    mocks.read.mockResolvedValue({ status: 'ok', value: METRICS, messages: [] });
    renderSection();
    const link = await screen.findByRole('link', { name: 'Exportați CSV' });
    expect(link.getAttribute('href')).toBe('http://localhost:3000/api/v1/admin/metrics/export');
  });

  it('draws the permission state from the api’s 403', async () => {
    mocks.read.mockResolvedValue({
      status: 'problem',
      problem: { type: 'https://easyesg.md/problems/insufficient-role', title: 'x', status: 403 },
    });
    renderSection();
    expect(await screen.findByText('Nu aveți acces la indicatorii de adopție')).toBeTruthy();
  });
});
