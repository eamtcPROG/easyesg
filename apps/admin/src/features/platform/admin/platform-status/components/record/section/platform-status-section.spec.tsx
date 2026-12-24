import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { PlatformStatusRecord } from '@easyesg/contracts';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { PlatformStatusSection } from './platform-status-section';

/**
 * A-24 between the operator's typing and the publication it sends (task 233; `architecture.md` §12.5.6's task-233 row).
 * The wire module is the mocked seam. Under test is what only the form decides: a window typed in Chișinău time sent as
 * the instants it names, a message's languages trimmed, and the Romanian a translation needs refused at the field before
 * any round trip. The browser journey (`e2e/admin/platform-status.spec.ts`) proves the same screen against the api.
 */
const mocks = vi.hoisted(() => ({ read: vi.fn(), publish: vi.fn() }));

vi.mock('../../../queries/platform-status', () => ({
  PLATFORM_STATUS_QUERY_KEY: ['admin', 'platform-status'],
  platformStatusQuery: () => ({ queryKey: ['admin', 'platform-status'], queryFn: mocks.read }),
  publishPlatformStatus: mocks.publish,
}));

// The read's signed-out arm navigates; no case here reaches it.
vi.mock('@tanstack/react-router', () => ({
  useLocation: () => ({ href: '/platform-status' }),
  useNavigate: () => () => undefined,
}));

const seeded: PlatformStatusRecord = {
  state: 'operational',
  messages: {},
  maintenance: null,
  revision: 1,
  changedByEmail: null,
  changedAt: Date.UTC(2026, 10, 1, 9, 0),
};

const answered = (record: PlatformStatusRecord) => ({ status: 'ok', value: record, messages: [] });

const renderSection = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </IntlProvider>
  );
  return render(<PlatformStatusSection />, { wrapper });
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.read.mockResolvedValue(answered(seeded));
  mocks.publish.mockResolvedValue({ status: 'ok', value: { id: 'version-2', revision: 2 }, messages: [] });
});

describe('A-24 · what a publication sends', () => {
  it('sends the window typed in Chișinău time as the instants it names, and each message trimmed', async () => {
    const user = userEvent.setup();
    renderSection();

    await user.click(await screen.findByRole('radio', { name: /Funcționare afectată/u }));
    await user.type(screen.getByLabelText('Română'), '  Exporturile întârzie. ');
    await user.click(screen.getByRole('checkbox', { name: 'Anunțați o mentenanță planificată' }));
    await user.type(screen.getByLabelText('Începe în ziua'), '2026-08-23');
    await user.type(screen.getByLabelText('Începe la ora'), '02:00');
    await user.type(screen.getByLabelText('Se încheie în ziua'), '2026-08-23');
    await user.type(screen.getByLabelText('Se încheie la ora'), '04:00');
    await user.click(screen.getByRole('button', { name: 'Publicați starea' }));

    await waitFor(() => expect(mocks.publish).toHaveBeenCalledTimes(1));
    // 02:00 and 04:00 on 23 August in Chișinău (UTC+3) — whatever zone the test's machine keeps.
    expect(mocks.publish.mock.calls[0]?.[0]).toEqual({
      state: 'degraded',
      messages: { ro: 'Exporturile întârzie.' },
      maintenance: { startsAt: Date.UTC(2026, 7, 22, 23, 0), endsAt: Date.UTC(2026, 7, 23, 1, 0) },
      revision: 1,
    });
  });

  it('refuses a translation with no Romanian at the field, and sends nothing', async () => {
    const user = userEvent.setup();
    renderSection();

    await user.type(await screen.findByLabelText('Engleză'), 'Exports are slow.');
    await user.click(screen.getByRole('button', { name: 'Publicați starea' }));

    // Once at the field and once in the summary above the form, which links to it.
    expect(await screen.findAllByText(/Mesajul în română lipsește/u)).toHaveLength(2);
    expect(screen.getByLabelText('Română')).toHaveAttribute('aria-invalid', 'true');
    expect(mocks.publish).not.toHaveBeenCalled();
  });
});

/** Task 294: beside the form, the help centre's card follows what is typed, before anything is published. */
describe('A-24 · what readers will see', () => {
  it('follows the state, the Romanian message and the window as they are typed', async () => {
    const user = userEvent.setup();
    renderSection();

    const preview = await screen.findByRole('region', { name: 'Cum apare în centrul de ajutor' });
    expect(preview).toHaveTextContent('Toate serviciile funcționează normal');

    await user.click(screen.getByRole('radio', { name: /Întrerupere/u }));
    await user.type(screen.getByLabelText('Română'), 'Revenim în curând.');
    await user.type(screen.getByLabelText('Engleză'), 'Back soon.');
    expect(preview).toHaveTextContent('Platforma nu este disponibilă');
    expect(preview).toHaveTextContent('Revenim în curând.');
    // In Romanian, whatever else is written.
    expect(preview).not.toHaveTextContent('Back soon.');

    await user.click(screen.getByRole('checkbox', { name: 'Anunțați o mentenanță planificată' }));
    expect(preview).not.toHaveTextContent('Mentenanță planificată');
    await user.type(screen.getByLabelText('Începe în ziua'), '2099-08-23');
    await user.type(screen.getByLabelText('Începe la ora'), '02:00');
    await user.type(screen.getByLabelText('Se încheie în ziua'), '2099-08-23');
    await user.type(screen.getByLabelText('Se încheie la ora'), '04:00');
    expect(preview).toHaveTextContent(/Mentenanță planificată: 23 august, 02:00.*04:00, ora Chișinăului\./u);
    expect(mocks.publish).not.toHaveBeenCalled();
  });
});
