import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MEMBERSHIP_ROLE, PROBLEM_TYPE, type AccountMembership, type NaceCodeMatch } from '@easyesg/contracts';
import { readPeriodVersions } from '@/client/period-versions/read-period-versions';
import { formats } from '@/i18n/formats';
import { API_OUTCOME } from '@/lib/api-outcome';
import { reporterTimezone } from '@/lib/legal-date';
import ro from '@/messages/ro.json';
import { createReportAction } from '../../actions/actions';
import { COMPANY_DETAIL, type CompanyDetailOffers } from '../../tools/company-details';
import type { YearPeriod } from '../../tools/offered-years';
import { NewReportForm } from './new-report-form';

/**
 * S-39's form (tasks 32.3, 288, 312): one page from which a report starts, its year opened with it. The pages a press
 * crosses are `e2e/web/reports.spec.ts`'s; which years are offered, and what a refusal marks, are the tools' own specs'.
 */
const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('../../actions/actions', () => ({ createReportAction: vi.fn() }));
// The activity picker's search, a Server Action no case here reaches: the picker opens on what it was handed.
vi.mock('@/features/entities/actions/actions', () => ({ searchActivityCodesAction: vi.fn() }));
vi.mock('@/client/period-versions/read-period-versions', () => ({ readPeriodVersions: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push }),
}));

const T = ro.organization.reports.create;
const PERIOD_WORDS = ro.organization.periods.record;
const LINA = { id: 'e1', name: 'Brutăria Lina SRL', missing: [] };
/** The same company as it is founded: with a name alone (task 314). */
const BARE = { ...LINA, missing: Object.values(COMPANY_DETAIL) };
const OFFERS: CompanyDetailOffers = {
  legalForms: [
    { value: 'srl', label: 'Societate cu răspundere limitată' },
    { value: 'sa', label: 'Societate pe acțiuni' },
  ],
  suggestions: [{ key: '2:10.71', code: '10.71', label: 'Fabricarea pâinii' } as NaceCodeMatch],
};
/** A name as a Moldovan register prints one, longer than its card. */
const LONG = {
  id: 'e2',
  name: 'Întreprinderea cu Capital Străin „Lina Logistică și Depozitare Nord” Societate cu Răspundere Limitată',
  missing: [],
};

const day = (date: string) => ({ date, timezone: reporterTimezone() });
const held = (fiscalYear: number, over: Partial<YearPeriod> = {}): YearPeriod => ({
  id: `p${String(fiscalYear)}`,
  entityId: 'e1',
  fiscalYear,
  start: day(`${String(fiscalYear)}-01-01`),
  end: day(`${String(fiscalYear)}-12-31`),
  due: null,
  templateVersion: '1.2.0',
  taxonomyVersion: '2026-02-01',
  reported: false,
  locked: false,
  ...over,
});

const acting = (role: AccountMembership['role']) => ({ role }) as AccountMembership;
const ADMINISTRATOR = acting(MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR);
const EDITOR = acting(MEMBERSHIP_ROLE.EDITOR);

type Props = Parameters<typeof NewReportForm>[0];

const form = (props: Partial<Props> = {}) => (
  <QueryClientProvider client={new QueryClient()}>
    <NextIntlClientProvider locale="ro" messages={ro} formats={formats} timeZone="Europe/Chisinau">
      <NewReportForm
        entities={[LINA]}
        periods={[]}
        membership={ADMINISTRATOR}
        currentYear={2026}
        offers={null}
        asked={{}}
        {...props}
      />
    </NextIntlClientProvider>
  </QueryClientProvider>
);

const submit = () => screen.getByRole('button', { name: T.submit });
const year = (name: string | RegExp) => screen.getByRole('radio', { name });
/** A year that cannot be chosen, by its reason too: its name is both (a browser puts the space between them). */
const refusedYear = (input: { readonly year: number; readonly reason: string }) =>
  year(new RegExp(`^${String(input.year)}\\s*${input.reason}$`, 'u'));
const company = () => screen.getByRole('region', { name: T.entity.title });
const yearSection = () => screen.getByRole('region', { name: T.year.title });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(readPeriodVersions).mockResolvedValue({ templateVersion: '1.3.0', taxonomyVersion: '2026-05-01' });
  window.history.replaceState(null, '', '/reports/new');
});

describe('S-39 · the company', () => {
  it('is stated where there is one, and never asked', () => {
    render(form());

    expect(within(company()).getByText(LINA.name)).toBeInTheDocument();
    expect(within(company()).queryByRole('radio')).toBeNull();
    expect(within(company()).queryByText(T.entity.hint)).toBeNull();
  });

  it('is asked where there are several, each name whole', () => {
    render(form({ entities: [LINA, LONG] }));

    const names = within(company()).getAllByRole('radio');
    expect(names).toHaveLength(2);
    expect(within(company()).getByRole('radio', { name: LONG.name })).not.toBeChecked();
  });

  it('settles which years can be chosen, and drops a year the new company cannot take', async () => {
    const user = userEvent.setup();
    render(form({ entities: [LINA, LONG], periods: [held(2026, { entityId: 'e2', reported: true })] }));

    await user.click(year('2026'));
    expect(window.location.search).toBe('?year=2026');
    await user.click(screen.getByRole('radio', { name: LONG.name }));

    expect(refusedYear({ year: 2026, reason: T.year.reported })).toBeDisabled();
    expect(refusedYear({ year: 2026, reason: T.year.reported })).not.toBeChecked();
    expect(window.location.search).toBe('?entity=e2');
    expect(screen.queryByText(T.year.dates)).toBeNull();
  });

  it('offers the way to add one where there is none', () => {
    render(form({ entities: [] }));
    expect(within(company()).getByRole('link', { name: T.entity.noneAction })).toBeInTheDocument();
  });
});

describe('S-39 · the company’s missing details (task 314)', () => {
  const ENTITY_WORDS = ro.organization.entities.record.identity;
  const details = () => screen.queryByRole('region', { name: T.details.title });
  const idno = () => screen.getByLabelText(ENTITY_WORDS.idno);
  const bare = (props: Partial<Props> = {}) => form({ entities: [BARE], offers: OFFERS, ...props });

  it('are asked of an administrator only where the company lacks one', () => {
    const { rerender } = render(bare());
    expect(details()).toBeInTheDocument();
    expect(idno()).toHaveValue('');

    rerender(bare({ entities: [LINA] }));
    expect(details()).toBeNull();
    rerender(bare({ offers: null }));
    expect(details()).toBeNull();
  });

  it('are not asked before the company is', () => {
    render(bare({ entities: [BARE, LONG] }));
    expect(details()).toBeNull();
  });

  it('travel with the report, those given alone', async () => {
    const user = userEvent.setup();
    vi.mocked(createReportAction).mockResolvedValue({ status: API_OUTCOME.Unreachable });
    render(bare());

    await user.type(idno(), '1003600158022');
    await user.click(year('2026'));
    await user.click(submit());

    await waitFor(() => expect(createReportAction).toHaveBeenCalledTimes(1));
    const sent = vi.mocked(createReportAction).mock.calls[0]?.[0];
    expect(sent?.entityDetails).toEqual({ idno: '1003600158022' });
    expect(sent?.periodToOpen?.fiscalYear).toBe(2026);
  });

  it('hold nobody up: a report starts with none given', async () => {
    const user = userEvent.setup();
    vi.mocked(createReportAction).mockResolvedValue({ status: API_OUTCOME.Unreachable });
    render(bare());

    await user.click(year('2026'));
    await user.click(submit());

    await waitFor(() => expect(createReportAction).toHaveBeenCalledTimes(1));
    expect(vi.mocked(createReportAction).mock.calls[0]?.[0]).not.toHaveProperty('entityDetails');
  });

  it('send the reader to a mistyped IDNO, said at the field until it holds', async () => {
    const user = userEvent.setup();
    render(bare());

    await user.click(year('2026'));
    await user.type(idno(), '1003600158023');
    expect(screen.queryByText(ENTITY_WORDS.idnoCheckDigits)).toBeNull();
    await user.click(submit());

    expect(screen.getByText(ENTITY_WORDS.idnoCheckDigits)).toBeInTheDocument();
    expect(idno()).toHaveFocus();
    expect(createReportAction).not.toHaveBeenCalled();

    await user.type(idno(), '{Backspace}2');
    expect(screen.queryByText(ENTITY_WORDS.idnoCheckDigits)).toBeNull();
  });
});

describe('S-39 · the year', () => {
  it('is asked from the start and chosen by nobody else, beside the scope as drawn', () => {
    render(form());

    const years = within(yearSection()).getAllByRole('radio');
    expect(years).toHaveLength(7);
    for (const radio of years) expect(radio).not.toBeChecked();
    expect(screen.getByRole('radio', { name: new RegExp(T.scope.basic.description, 'u') })).toBeChecked();
    expect(screen.getByText(T.pins.waits)).toBeInTheDocument();
  });

  it('says why a year cannot be chosen', () => {
    render(form({ periods: [held(2025, { reported: true }), held(2024, { locked: true })] }));

    expect(refusedYear({ year: 2025, reason: T.year.reported })).toBeDisabled();
    expect(refusedYear({ year: 2024, reason: T.year.locked })).toBeDisabled();
    expect(year('2026')).toBeEnabled();
  });

  it('keeps the choice in the address, and opens on the one the address names', async () => {
    const user = userEvent.setup();
    const { unmount } = render(form());
    await user.click(year('2026'));
    expect(window.location.search).toBe('?entity=e1&year=2026');
    unmount();

    render(form({ asked: { entityId: 'e1', year: 2026 } }));
    expect(year('2026')).toBeChecked();
  });

  it('brings its calendar year as text, and an optional due date', async () => {
    const user = userEvent.setup();
    render(form());
    await user.click(year('2026'));

    expect(within(yearSection()).getByText(/1 ianuarie\s–\s31 decembrie 2026/u)).toBeInTheDocument();
    expect(screen.getByLabelText(T.year.dueOptional)).toHaveValue('');
    expect(screen.queryByLabelText(PERIOD_WORDS.start)).toBeNull();
  });

  it('gives the dates their fields on request, the reader on the first', async () => {
    const user = userEvent.setup();
    render(form({ asked: { year: 2026 } }));
    await user.click(screen.getByRole('button', { name: T.year.changeDates }));

    expect(screen.getByLabelText(PERIOD_WORDS.start)).toHaveFocus();
    expect(screen.getByLabelText(PERIOD_WORDS.start)).toHaveValue('2026-01-01');
    expect(screen.getByLabelText(PERIOD_WORDS.end)).toHaveValue('2026-12-31');
    expect(screen.queryByRole('button', { name: T.year.changeDates })).toBeNull();
  });

  it('already open states its dates and its due date, and changes neither', () => {
    const open = held(2026, { start: day('2026-04-01'), end: day('2027-03-31'), due: day('2027-06-30') });
    render(form({ periods: [open], asked: { year: 2026 } }));

    expect(within(yearSection()).getByText(/1 aprilie 2026\s–\s31 martie 2027/u)).toBeInTheDocument();
    expect(within(yearSection()).getByText('30 iunie 2027')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: T.year.changeDates })).toBeNull();
    expect(screen.queryByLabelText(T.year.dueOptional)).toBeNull();
  });

  it('with none left says so and leads to the reports', () => {
    const all = [2027, 2026, 2025, 2024, 2023, 2022, 2021].map((each) => held(each, { reported: true }));
    render(form({ periods: all }));

    expect(within(yearSection()).getByText(T.year.noneLeft)).toBeInTheDocument();
    expect(within(yearSection()).getByRole('link', { name: T.year.seeReports })).toHaveAttribute('href', '/reports');
    expect(within(yearSection()).queryByRole('radio')).toBeNull();
  });
});

describe('S-39 · a reader who does not open years', () => {
  it('is offered the years that exist, and told who opens the others', () => {
    render(form({ membership: EDITOR, periods: [held(2026), held(2025, { reported: true })] }));

    expect(within(yearSection()).getAllByRole('radio')).toHaveLength(2);
    expect(within(yearSection()).getByText(T.year.othersOpenedBy)).toBeInTheDocument();
  });

  it('is told that and nothing else where none is open, and is put on it by the confirm', async () => {
    const user = userEvent.setup();
    render(form({ membership: EDITOR, periods: [held(2025, { reported: true })] }));

    expect(within(yearSection()).queryByRole('radio')).toBeNull();
    await user.click(submit());
    expect(within(yearSection()).getByText(T.year.noneOpen)).toHaveFocus();
    expect(createReportAction).not.toHaveBeenCalled();
  });
});

describe('S-39 · the versions', () => {
  it('are the open year’s own, asked of nobody', () => {
    render(form({ periods: [held(2026)], asked: { year: 2026 } }));

    expect(screen.getByText('1.2.0')).toBeInTheDocument();
    expect(screen.getByText('2026-02-01')).toBeInTheDocument();
    expect(readPeriodVersions).not.toHaveBeenCalled();
  });

  it('follow the first day of a year not open yet', async () => {
    const user = userEvent.setup();
    render(form());
    await user.click(year('2026'));

    expect(await screen.findByText('1.3.0')).toBeInTheDocument();
    expect(readPeriodVersions).toHaveBeenLastCalledWith({ startsOn: '2026-01-01' });
    await user.click(year('2025'));
    await waitFor(() => expect(readPeriodVersions).toHaveBeenLastCalledWith({ startsOn: '2025-01-01' }));
    expect(screen.queryByText(T.pins.waits)).toBeNull();
  });

  it('that cannot be read say so, and hold nothing up', async () => {
    vi.mocked(readPeriodVersions).mockResolvedValue(null);
    render(form({ asked: { year: 2026 } }));

    expect(await screen.findByText(T.pins.unavailable)).toBeInTheDocument();
    expect(submit()).toBeEnabled();
  });
});

describe('S-39 · the confirm', () => {
  it('is held in the server’s HTML, where a press has no handler to reach', () => {
    const served = document.createElement('div');
    served.innerHTML = renderToString(form({ asked: { year: 2026 } }));
    const servedSubmit = [...served.querySelectorAll('button')].find((button) => button.textContent === T.submit);
    expect(servedSubmit?.disabled).toBe(true);
  });

  it('names the company alone when neither is chosen, puts the reader on it, and creates nothing', async () => {
    const user = userEvent.setup();
    render(form({ entities: [LINA, LONG] }));
    await user.click(submit());

    expect(screen.getByRole('radiogroup', { name: T.entity.title })).toHaveAccessibleDescription(T.entity.missing);
    expect(screen.getByRole('radio', { name: LINA.name })).toHaveFocus();
    expect(screen.queryByText(T.year.missing)).toBeNull();
    expect(createReportAction).not.toHaveBeenCalled();
  });

  it('names the year, on the first that can be chosen, and forgets it at the next choice', async () => {
    const user = userEvent.setup();
    render(form({ periods: [held(2027, { reported: true })] }));
    await user.click(submit());

    expect(screen.getByText(T.year.missing)).toBeInTheDocument();
    expect(year('2026')).toHaveFocus();
    await user.click(year('2026'));
    expect(screen.queryByText(T.year.missing)).toBeNull();
  });

  it('names a date left empty and puts the reader on it', async () => {
    const user = userEvent.setup();
    render(form({ asked: { year: 2026 } }));
    await user.click(screen.getByRole('button', { name: T.year.changeDates }));
    await user.clear(screen.getByLabelText(PERIOD_WORDS.end));
    await user.click(submit());

    expect(screen.getByLabelText(PERIOD_WORDS.end)).toHaveAccessibleDescription(PERIOD_WORDS.endRequired);
    expect(screen.getByLabelText(PERIOD_WORDS.end)).toHaveFocus();
    expect(createReportAction).not.toHaveBeenCalled();
  });

  it('opens the year and creates its report in one request, then goes to the report', async () => {
    const user = userEvent.setup();
    vi.mocked(createReportAction).mockResolvedValue({ status: 'ok', value: { id: 'r1' }, messages: [] } as never);
    render(form());
    await user.click(year('2026'));
    await user.type(screen.getByLabelText(T.year.dueOptional), '2027-04-30');
    await user.click(submit());

    await waitFor(() => expect(push).toHaveBeenCalledWith('/reports/r1'));
    expect(createReportAction).toHaveBeenCalledExactlyOnceWith({
      periodToOpen: {
        reportingEntityId: 'e1',
        fiscalYear: 2026,
        periodStart: day('2026-01-01'),
        periodEnd: day('2026-12-31'),
        dueDate: day('2027-04-30'),
      },
      scope: 'basic',
    });
  });

  it('names the period alone for a year already open', async () => {
    const user = userEvent.setup();
    vi.mocked(createReportAction).mockResolvedValue({ status: 'ok', value: { id: 'r1' }, messages: [] } as never);
    render(form({ membership: EDITOR, periods: [held(2026)], asked: { year: 2026 } }));
    await user.click(submit());

    await waitFor(() => expect(push).toHaveBeenCalledWith('/reports/r1'));
    expect(createReportAction).toHaveBeenCalledExactlyOnceWith({ reportingPeriodId: 'p2026', scope: 'basic' });
  });

  it('shows a refusal about the dates at the dates, in fields', async () => {
    const user = userEvent.setup();
    vi.mocked(createReportAction).mockResolvedValue({
      status: API_OUTCOME.Problem,
      problem: { status: 409, type: PROBLEM_TYPE.PeriodOverlaps, title: 'Perioadele se suprapun' },
    });
    render(form({ asked: { year: 2026 } }));
    await user.click(submit());

    expect(await screen.findByLabelText(PERIOD_WORDS.start)).toHaveAccessibleDescription(PERIOD_WORDS.datesOverlap);
    expect(screen.getByLabelText(PERIOD_WORDS.end)).toHaveAccessibleDescription(PERIOD_WORDS.datesOverlap);
    expect(push).not.toHaveBeenCalled();
  });
});
