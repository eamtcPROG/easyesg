import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { CredentialsScreen } from './credentials-screen';

/**
 * A-19 against the real Romanian catalogue (task 151). The wire module is the mocked seam; under test
 * are the screen's own duties — the states `design_spec.md` §5.2 A-19 lists, that one card opens at
 * a time and asks for the password itself, when a password goes, where a notice is drawn, and where the focus is left.
 * The browser journey (`e2e/admin/credentials.spec.ts`) proves the same screen against the api.
 */
const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  change: vi.fn(),
  begin: vi.fn(),
  confirm: vi.fn(),
  issue: vi.fn(),
}));

vi.mock('../../../queries/credentials', () => ({
  ADMIN_CREDENTIALS_QUERY_KEY: ['admin', 'credentials'],
  adminCredentialsQuery: () => ({ queryKey: ['admin', 'credentials'], queryFn: mocks.read }),
  changeAdminPassword: mocks.change,
  beginAdminReenrolment: mocks.begin,
  confirmAdminReenrolment: mocks.confirm,
  issueAdminRecoveryCodes: mocks.issue,
}));

// The recovery-code card's signed-out arm navigates; no case here reaches it.
vi.mock('@tanstack/react-router', () => ({ Navigate: () => null, useLocation: () => '/credentials' }));
vi.mock('~/shared/console-link', () => ({
  // The back control's link (task 203.5), drawn as the anchor the router would render.
  ConsoleLink: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const ACCOUNT = {
  id: 'a',
  email: 'operator@easyesg.md',
  role: 'platform_administrator',
  consoleRoles: ['support'] as never[],
  // The register's permission, so the console home is A-02 (task 67.13).
  permissions: ['organizations.read'] as never[],
} as const;
const ISSUED_AT = Date.UTC(2026, 8, 14, 9, 0);
const standing = (recoveryCodesIssuedAt: number | null, recoveryCodesRemaining: number) => ({
  status: 'ok',
  value: { recoveryCodesIssuedAt, recoveryCodesRemaining },
  messages: [],
});
/** The typed key, whole: the inventory draws it in groups of four, so no one element's own text is the key (task 289). */
const theKey = (_: string, element: Element | null) =>
  element?.tagName === 'P' && element.textContent === 'JBSWY3DPEHPK3PXP';
const CODES = Array.from({ length: 10 }, (_, index) => `AAAA-BBBB-CCCC-${String(index).padStart(4, '0')}`);

const renderScreen = (arrival?: 'recovered', from?: string) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </IntlProvider>
  );
  return render(<CredentialsScreen account={ACCOUNT} arrival={arrival} from={from} />, { wrapper });
};

const region = (name: string) => screen.getByRole('region', { name });
/** The one current-password field on the screen: `getBy` fails where a second card asks for it too. */
const gate = () => screen.getByLabelText('Parola actuală');
const open = async (user: ReturnType<typeof userEvent.setup>, card: string, trigger: string) =>
  user.click(await within(region(card)).findByRole('button', { name: trigger }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('A-19 · my credentials (task 151)', () => {
  // Task 203.5 (`design_spec.md` §4.7): ↩ to the page the account menu was opened from, the console home when none.
  it('returns to the page it was opened from, and to the console home when there is none', () => {
    const { unmount } = renderScreen(undefined, '/accounts?panel=invite');
    expect(screen.getByRole('link', { name: 'Înapoi' })).toHaveAttribute(
      'href',
      '/accounts?panel=invite',
    );
    unmount();
    renderScreen('recovered');
    expect(screen.getByRole('link', { name: 'Înapoi' })).toHaveAttribute('href', '/organizations');
  });

  it('issues the first set only with the current password, shows it once, then returns to the count', async () => {
    const user = userEvent.setup();
    mocks.read.mockResolvedValueOnce(standing(null, 0)).mockResolvedValue(standing(ISSUED_AT, 10));
    mocks.issue.mockResolvedValue({ status: 'ok', value: { recoveryCodes: CODES }, messages: [] });
    renderScreen();

    const codes = region('Coduri de recuperare');
    await within(codes).findByText('Nu ați emis încă niciun set de coduri de recuperare');

    expect(within(codes).getByText('Niciun set emis')).toBeInTheDocument();
    // At rest the screen asks for no password at all.
    expect(screen.queryByLabelText('Parola actuală')).not.toBeInTheDocument();

    await open(user, 'Coduri de recuperare', 'Emiteți coduri de recuperare');
    expect(gate()).toHaveFocus();
    // No password, no request: the field refuses, and says why.
    await user.click(within(codes).getByRole('button', { name: 'Emiteți coduri de recuperare' }));
    expect((await screen.findAllByText(/Parola actuală lipsește/)).length).toBe(2); // the summary, and beside the field
    expect(mocks.issue).not.toHaveBeenCalled();

    await user.type(gate(), 'Parola123!');
    await user.click(within(codes).getByRole('button', { name: 'Emiteți coduri de recuperare' }));

    const list = await within(codes).findByRole('list', { name: 'Codurile de recuperare' });
    expect(mocks.issue.mock.calls[0][0]).toEqual({ password: 'Parola123!' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(10);
    // "Shown once" is said before the list, in reading order — useful only in advance.
    const help = within(codes).getByText(/Le vedeți acum o singură dată/);
    expect(help.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByLabelText('Parola actuală')).not.toBeInTheDocument();
    // Shown once, so nothing else may open over them.
    expect(within(region('Parolă')).getByRole('button', { name: 'Schimbați parola' })).toBeDisabled();

    await user.click(within(codes).getByRole('button', { name: 'Le-am păstrat' }));
    expect(await within(codes).findByText(/^10 coduri nefolosite din setul emis pe/)).toBeInTheDocument();
    expect(within(codes).getByText('Active')).toBeInTheDocument();
    expect(within(codes).getByRole('button', { name: 'Emiteți un set nou' })).toHaveFocus();
  });

  it('asks for the current password once across a re-enrolment’s two steps, and shows it in neither after', async () => {
    const user = userEvent.setup();
    mocks.read.mockResolvedValue(standing(ISSUED_AT, 10));
    mocks.begin.mockResolvedValue({
      status: 'ok',
      value: { secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/easyesg:operator?secret=JBSWY3DPEHPK3PXP' },
      messages: [],
    });
    mocks.confirm.mockResolvedValue({ status: 'ok', value: undefined, messages: [] });
    renderScreen();

    const factor = region('Al doilea factor');
    await open(user, 'Al doilea factor', 'Configurați o aplicație nouă');
    await user.type(gate(), 'Parola123!');
    await user.click(within(factor).getByRole('button', { name: 'Continuați' }));

    expect(await within(factor).findByText(theKey)).toBeInTheDocument();
    expect(mocks.begin.mock.calls[0][0]).toEqual({ password: 'Parola123!' });
    // Typed once: the confirmation sends the same password, and asks for nothing but the code.
    expect(screen.queryByLabelText('Parola actuală')).not.toBeInTheDocument();

    await user.type(within(factor).getByLabelText('Cod de verificare din aplicația nouă'), '123456');
    await user.click(within(factor).getByRole('button', { name: 'Activați aplicația nouă' }));

    await within(factor).findByText('Aplicația nouă de autentificare este activă');
    expect(mocks.confirm.mock.calls[0][0]).toEqual({ password: 'Parola123!', code: '123456' });
    expect(within(factor).queryByText(theKey)).not.toBeInTheDocument();
    expect(within(factor).getByRole('button', { name: 'Configurați o aplicație nouă' })).toHaveFocus();
  });

  it('draws a refusal inside the card that acted, which stays open with both passwords emptied', async () => {
    const user = userEvent.setup();
    mocks.read.mockResolvedValue(standing(ISSUED_AT, 10));
    mocks.change.mockResolvedValue({
      status: 'problem',
      problem: {
        type: 'https://easyesg.md/problems/credential-invalid',
        status: 403,
        title: 'Parola actuală nu este corectă',
        detail: 'Parola actuală nu este corectă, așa că nu a fost modificat nimic.',
      },
    });
    renderScreen();

    const password = region('Parolă');
    await open(user, 'Parolă', 'Schimbați parola');
    await user.type(gate(), 'Gresita123!');
    await user.type(within(password).getByLabelText('Parola nouă'), 'ParolaNoua123!');
    await user.click(within(password).getByRole('button', { name: 'Schimbați parola' }));

    const alert = await within(password).findByRole('alert');
    expect(alert).toHaveTextContent('nu a fost modificat nimic');
    expect(mocks.change.mock.calls[0][0]).toEqual({
      currentPassword: 'Gresita123!',
      password: 'ParolaNoua123!',
      terminateOtherSessions: false,
    });
    expect(gate()).toHaveValue('');
    expect(within(password).getByLabelText('Parola nouă')).toHaveValue('');
    expect(within(region('Al doilea factor')).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('holds every other write still while one runs', async () => {
    const user = userEvent.setup();
    mocks.read.mockResolvedValue(standing(ISSUED_AT, 10));
    mocks.change.mockReturnValue(new Promise(() => {}));
    renderScreen();

    const password = region('Parolă');
    await open(user, 'Parolă', 'Schimbați parola');
    await user.type(gate(), 'Parola123!');
    await user.type(within(password).getByLabelText('Parola nouă'), 'ParolaNoua123!');
    await user.click(within(password).getByRole('button', { name: 'Schimbați parola' }));

    const begin = within(region('Al doilea factor')).getByRole('button', {
      name: 'Configurați o aplicație nouă',
    });
    await waitFor(() => expect(begin).toBeDisabled());
  });

  it('opens one card at a time, closing the one before it', async () => {
    const user = userEvent.setup();
    mocks.read.mockResolvedValue(standing(ISSUED_AT, 10));
    renderScreen();

    await open(user, 'Parolă', 'Schimbați parola');
    await user.type(gate(), 'Parola123!');
    await open(user, 'Coduri de recuperare', 'Emiteți un set nou');

    expect(within(region('Parolă')).queryByLabelText('Parola nouă')).not.toBeInTheDocument();
    // The one field left is the opened card's, empty, under what the new set will do.
    expect(within(region('Coduri de recuperare')).getByLabelText('Parola actuală')).toBe(gate());
    expect(gate()).toHaveValue('');
    expect(gate()).toHaveFocus();
    expect(screen.getByText(/Un set nou îl înlocuiește pe cel actual/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Renunțați' }));
    expect(within(region('Coduri de recuperare')).getByRole('button', { name: 'Emiteți un set nou' })).toHaveFocus();
  });

  it('names the codes left in the arrival notice after a recovery sign-in', async () => {
    mocks.read.mockResolvedValue(standing(ISSUED_AT, 9));
    renderScreen('recovered');

    expect(await screen.findByText(/V-au mai rămas 9 coduri nefolosite\./)).toBeInTheDocument();
    expect(screen.getByText('Ați intrat cu un cod de recuperare')).toBeInTheDocument();
  });

  it('keeps the password and the second factor usable when the codes cannot be read, with a retry for that region', async () => {
    const user = userEvent.setup();
    mocks.read.mockResolvedValueOnce({ status: 'unreachable' }).mockResolvedValue(standing(ISSUED_AT, 10));
    renderScreen();

    const codes = region('Coduri de recuperare');
    await within(codes).findByText('Codurile de recuperare nu au putut fi încărcate');
    expect(within(region('Parolă')).getByRole('button', { name: 'Schimbați parola' })).toBeEnabled();
    expect(
      within(region('Al doilea factor')).getByRole('button', { name: 'Configurați o aplicație nouă' }),
    ).toBeEnabled();

    await user.click(within(codes).getByRole('button', { name: 'Încercați din nou' }));
    expect(await within(codes).findByText(/^10 coduri nefolosite/)).toBeInTheDocument();
  });

  it('warns when every code of a set is spent, with one act to issue another', async () => {
    mocks.read.mockResolvedValue(standing(ISSUED_AT, 0));
    renderScreen();

    const codes = region('Coduri de recuperare');
    await within(codes).findByText('Nu mai aveți coduri de recuperare');
    expect(within(codes).getByText('Toate folosite')).toBeInTheDocument();
    expect(within(codes).getAllByRole('button', { name: 'Emiteți un set nou' })).toHaveLength(1);
  });
});
