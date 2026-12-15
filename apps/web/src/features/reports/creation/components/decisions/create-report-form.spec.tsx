import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { createReportAction } from '../../actions/actions';
import { CreateReportForm } from './create-report-form';

/**
 * S-39's confirm (task 32.3) on either side of hydration: the server's HTML holds it, so a press before its handler
 * exists is refused in plain sight rather than lost, and the browser's render opens it. The pages a press crosses are
 * `e2e/web/reports.spec.ts`'s.
 */
const push = vi.hoisted(() => vi.fn());
vi.mock('../../actions/actions', () => ({ createReportAction: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push }),
}));

const PERIOD = '018f0000-0000-7000-8000-000000000001';
const SUBMIT = ro.organization.reports.create.submit;

const form = (
  <NextIntlClientProvider locale="ro" messages={ro}>
    <CreateReportForm periodId={PERIOD} />
  </NextIntlClientProvider>
);

/** The confirm as the server sends it — the one button of that name, read from the markup. */
const servedSubmit = (): HTMLButtonElement | undefined => {
  const served = document.createElement('div');
  served.innerHTML = renderToString(form);
  return [...served.querySelectorAll('button')].find((button) => button.textContent === SUBMIT);
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('S-39 · the confirm', () => {
  it('is held in the server’s HTML, where a press has no handler to reach', () => {
    expect(servedSubmit()?.disabled).toBe(true);
  });

  it('is open once the browser renders it, and creates the report', async () => {
    const user = userEvent.setup();
    vi.mocked(createReportAction).mockResolvedValue({ status: 'ok', value: { id: 'r1' }, messages: [] } as never);
    render(form);

    const submit = screen.getByRole('button', { name: SUBMIT });
    expect(submit).toBeEnabled();
    await user.click(submit);

    await waitFor(() => expect(push).toHaveBeenCalledWith('/reports/r1'));
    expect(createReportAction).toHaveBeenCalledWith({ reportingPeriodId: PERIOD, scope: 'basic' });
  });
});
