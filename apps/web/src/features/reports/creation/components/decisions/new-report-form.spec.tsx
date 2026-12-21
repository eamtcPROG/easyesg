import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReportingPeriod } from '@easyesg/contracts';
import { formats } from '@/i18n/formats';
import ro from '@/messages/ro.json';
import { createReportAction } from '../../actions/actions';
import { NewReportForm } from './new-report-form';

/**
 * S-39's form (tasks 32.3, 288): three questions from the start, a choice written to the address, and a confirm that
 * names what is missing. The pages a press crosses are `e2e/web/reports.spec.ts`'s.
 */
const { push, replace } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('../../actions/actions', () => ({ createReportAction: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push, replace }),
}));

const T = ro.organization.reports.create;
const ENTITIES = [
  { id: 'e1', name: 'Brutăria Lina SRL' },
  { id: 'e2', name: 'Moara Veche SRL' },
];
const PERIOD = {
  id: 'p1',
  fiscalYear: 2026,
  periodStart: { date: '2026-01-01', timeZone: 'Europe/Chisinau' },
  periodEnd: { date: '2026-12-31', timeZone: 'Europe/Chisinau' },
  templateVersion: '1.3.0',
  taxonomyVersion: '2026-05-01',
} as unknown as ReportingPeriod;

type Props = Parameters<typeof NewReportForm>[0];

const form = (props: Partial<Props> = {}) => (
  <NextIntlClientProvider locale="ro" messages={ro} formats={formats} timeZone="Europe/Chisinau">
    <NewReportForm entities={ENTITIES} periods={[]} chosen={{}} {...props} />
  </NextIntlClientProvider>
);

const chosen: Partial<Props> = { periods: [PERIOD], chosen: { entityId: 'e1', periodId: 'p1' } };
const submit = () => screen.getByRole('button', { name: T.submit });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('S-39 · the questions', () => {
  it('are all three there before anything is chosen, the period saying what it waits on', () => {
    render(form());

    expect(within(screen.getByRole('radiogroup', { name: T.entity.title })).getAllByRole('radio')).toHaveLength(2);
    expect(within(screen.getByRole('region', { name: T.period.title })).getByText(T.period.waits)).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: T.period.title })).toBeNull();
    expect(screen.getByRole('radio', { name: new RegExp(T.scope.basic.description, 'u') })).toBeChecked();
    expect(screen.getByText(T.pins.waits)).toBeInTheDocument();
  });

  it('write the entity to the address, and the period beside the entity it belongs to', async () => {
    const user = userEvent.setup();
    const { unmount } = render(form());
    await user.click(screen.getByRole('radio', { name: 'Moara Veche SRL' }));
    expect(replace).toHaveBeenLastCalledWith('/reports/new?entity=e2', { scroll: false });
    unmount();

    render(form({ periods: [PERIOD], chosen: { entityId: 'e1' } }));
    await user.click(screen.getByRole('radio', { name: /^2026/u }));
    expect(replace).toHaveBeenLastCalledWith('/reports/new?entity=e1&period=p1', { scroll: false });
  });

  it('show the chosen period’s versions, once each', () => {
    render(form(chosen));

    expect(screen.getByText('1.3.0')).toBeInTheDocument();
    expect(screen.getByText('2026-05-01')).toBeInTheDocument();
    expect(screen.queryByText(T.pins.waits)).toBeNull();
  });

  it('say an entity has no free period in the period’s own place', () => {
    render(form({ chosen: { entityId: 'e1' } }));

    expect(within(screen.getByRole('region', { name: T.period.title })).getByText(T.period.noneTitle)).toBeInTheDocument();
  });
});

describe('S-39 · the confirm', () => {
  it('is held in the server’s HTML, where a press has no handler to reach', () => {
    const served = document.createElement('div');
    served.innerHTML = renderToString(form(chosen));
    const servedSubmit = [...served.querySelectorAll('button')].find((button) => button.textContent === T.submit);
    expect(servedSubmit?.disabled).toBe(true);
  });

  it('names the entity when it is what is missing, puts the reader on it, and creates nothing', async () => {
    const user = userEvent.setup();
    render(form());
    await user.click(submit());

    expect(screen.getByRole('radiogroup', { name: T.entity.title })).toHaveAccessibleDescription(T.entity.missing);
    expect(screen.getByRole('radio', { name: 'Brutăria Lina SRL' })).toHaveFocus();
    expect(createReportAction).not.toHaveBeenCalled();
  });

  it('names the period once an entity is chosen, and forgets it at the next choice', async () => {
    const user = userEvent.setup();
    render(form({ periods: [PERIOD], chosen: { entityId: 'e1' } }));
    await user.click(submit());

    expect(screen.getByText(T.period.missing)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /^2026/u }));
    expect(screen.queryByText(T.period.missing)).toBeNull();
  });

  it('creates the report once both are chosen, with the scope as drawn', async () => {
    const user = userEvent.setup();
    vi.mocked(createReportAction).mockResolvedValue({ status: 'ok', value: { id: 'r1' }, messages: [] } as never);
    render(form(chosen));
    await user.click(submit());

    await waitFor(() => expect(push).toHaveBeenCalledWith('/reports/r1'));
    expect(createReportAction).toHaveBeenCalledWith({ reportingPeriodId: 'p1', scope: 'basic' });
  });
});
