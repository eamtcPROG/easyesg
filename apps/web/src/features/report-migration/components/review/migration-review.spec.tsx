import { PROBLEM_TYPE, type MigrationReview as MigrationReviewRead, type Report } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formats } from '@/i18n/formats';
import { API_OUTCOME } from '@/lib/api-outcome';
import ro from '@/messages/ro.json';
import { keepMigratedReportAction, putReportBackAction } from '../../actions/actions';
import { MigrationReview } from './migration-review';

/**
 * S-49's card after a decision the api did not take (task 67.20) — the three answers a journey cannot reach without a
 * second administrator, a locked period or a dead service. The two it does take are `e2e/admin/taxonomy-console.spec.ts`'s.
 */
vi.mock('../../actions/actions', () => ({ keepMigratedReportAction: vi.fn(), putReportBackAction: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

const WORDS = ro.organization.reports.migration;
const REPORT = {
  id: 'r1',
  reportingPeriodId: 'p1',
  subject: { reportingEntityId: 'e1', entityName: 'Brutăria Lina SRL', fiscalYear: 2026 },
} as Report;
const REVIEW: MigrationReviewRead = { from: '2026-05-01', to: '2027-01-01', migratedAt: Date.UTC(2026, 11, 2), fields: [] };

const draw = () => {
  render(
    <NextIntlClientProvider locale="ro" messages={ro} formats={formats} timeZone="Europe/Chisinau">
      <MigrationReview report={REPORT} review={REVIEW} />
    </NextIntlClientProvider>,
  );
  return userEvent.setup();
};

const refused = (input: { type: string; status: number }) =>
  ({ status: API_OUTCOME.Problem, problem: { title: 'x', ...input } }) as never;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('S-49 · a decision the api did not take', () => {
  it('says nothing is left to decide where a colleague decided first, with the way on to the report', async () => {
    vi.mocked(keepMigratedReportAction).mockResolvedValue(refused({ type: 'about:blank', status: 404 }));
    const user = draw();
    await user.click(screen.getByRole('button', { name: WORDS.keep.label }));

    expect(await screen.findByText(WORDS.outcome.nothing.title)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: WORDS.open })).toHaveAttribute('href', '/reports/r1');
    expect(screen.queryByRole('button', { name: WORDS.keep.label })).toBeNull();
  });

  it('leads to the period where it was locked since the move, the decisions still offered', async () => {
    vi.mocked(putReportBackAction).mockResolvedValue(refused({ type: PROBLEM_TYPE.ReportNotEditable, status: 409 }));
    const user = draw();
    await user.click(screen.getByRole('button', { name: WORDS.putBack.label }));
    await user.click(screen.getByRole('button', { name: WORDS.confirm.confirm }));

    expect(await screen.findByText(WORDS.outcome.locked.title)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: WORDS.outcome.locked.action })).toHaveAttribute('href', '/entities/e1/periods/p1');
    expect(screen.getByRole('button', { name: WORDS.keep.label })).toBeEnabled();
  });

  it('says a decision no answer came back for may be made again', async () => {
    vi.mocked(keepMigratedReportAction).mockResolvedValue({ status: API_OUTCOME.Unreachable });
    const user = draw();
    await user.click(screen.getByRole('button', { name: WORDS.keep.label }));

    expect(await screen.findByText(WORDS.outcome.unreachable.title)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: WORDS.keep.label })).toBeEnabled();
  });
});
