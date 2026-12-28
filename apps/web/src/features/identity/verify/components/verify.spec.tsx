import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Component, type ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import {
  PENDING_EMAIL_STORAGE_KEY,
  RESEND_SENT_AT_STORAGE_KEY,
} from '../../shared/tools/constants';
import { watchRegistration } from '@/client/session/registration-watch';
import { resendVerificationAction, verifyEmailAction } from '../actions/actions';
import { ConfirmEmail } from './confirm-email';
import { VerificationPending } from './verification-pending';

vi.mock('../actions/actions', () => ({
  verifyEmailAction: vi.fn(),
  resendVerificationAction: vi.fn(),
}));

/** The sign-out the switch-or-stay state's form posts to (task 160) — a Server Action, so stubbed here. */
vi.mock('../../shared/actions/actions', () => ({ signOutAction: vi.fn() }));

/** The waiting page's poll (task 308), which has a spec of its own; here it is started, stopped and answered by hand. */
const stopWatching = vi.hoisted(() => vi.fn());
vi.mock('@/client/session/registration-watch', () => ({ watchRegistration: vi.fn(() => stopWatching) }));

/**
 * The router the confirm surface pushes an account confirmed into setup with (task 155), and the waiting page goes on
 * with (task 308) — one object, as the real one is across renders.
 */
const { push, replace, router } = vi.hoisted(() => {
  const navigation = { push: vi.fn(), replace: vi.fn() };
  return { ...navigation, router: navigation };
});

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => router,
}));

const verify = vi.mocked(verifyEmailAction);
const resend = vi.mocked(resendVerificationAction);
const watch = vi.mocked(watchRegistration);

const withIntl = (node: React.ReactNode) => (
  <NextIntlClientProvider locale="ro" messages={{ identity: ro.identity, chrome: ro.chrome }}>
    {node}
  </NextIntlClientProvider>
);

const EMAIL = 'ana.rusu@brutaria-lina.md';
const TOKEN = 'a'.repeat(43);

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});

describe('S-02 · confirm surface (?token=…)', () => {
  it('holds the confirmation in the server’s HTML, where a press has no handler to reach', () => {
    const served = document.createElement('div');
    served.innerHTML = renderToString(withIntl(<ConfirmEmail token={TOKEN} />));
    const confirm = [...served.querySelectorAll('button')].find((button) => button.textContent === 'Confirmați adresa');
    expect(confirm?.disabled).toBe(true);
    // Open once the browser renders it: every case below presses it.
  });

  it('consumes the token only on the explicit action, never on render (task 19)', async () => {
    const user = userEvent.setup();
    verify.mockResolvedValue({
      status: 'ok',
      value: { id: '018…', email: EMAIL, status: 'active', heldAccount: null },
      messages: [],
    });
    render(withIntl(<ConfirmEmail token={TOKEN} />));

    // Rendering alone must not spend the single use — a mail scanner opened this URL.
    expect(verify).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Confirmați adresa' }));
    await waitFor(() => expect(verify).toHaveBeenCalledWith({ token: TOKEN }));

    // Success confirms what happened and offers the next step (§8.1: never a bare toast).
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('Adresa este confirmată');
    expect(screen.getByRole('link', { name: 'Mergeți la autentificare' })).toHaveAttribute(
      'href',
      '/sign-in',
    );
  });

  it('renders an invalid link as the API states it, with the resend route as the way out', async () => {
    const user = userEvent.setup();
    verify.mockResolvedValue({
      status: 'problem',
      problem: {
        type: 'https://easyesg.md/problems/verification-token-invalid',
        status: 400,
        title: 'Linkul de confirmare nu este valid',
        detail: 'Acest link de confirmare nu mai este valid…',
      },
    });
    render(withIntl(<ConfirmEmail token={TOKEN} />));

    await user.click(screen.getByRole('button', { name: 'Confirmați adresa' }));

    const callout = await screen.findByRole('alert');
    expect(callout).toHaveTextContent('Linkul de confirmare nu este valid');
    expect(screen.getByRole('link', { name: 'Cereți un link nou' })).toHaveAttribute(
      'href',
      '/verify',
    );
    // The failed link's surface still offers the button — the user may retry.
    //
    // **`waitFor`, because `isPending` and the state the transition sets do not have to commit
    // together.** `findByRole('alert')` above resolves as soon as `setResult` lands, and React may
    // flip `useTransition`'s pending flag in a *later* commit — so a bare assertion here reads the
    // button mid-transition and finds it `disabled` with `aria-busy="true"`. Flaky rather than
    // wrong: it passed six local runs and both CI jobs that ran `pnpm test` on the commit before
    // this one, then failed in one of the two jobs running the identical command on the next.
    // `access-board.spec.tsx` already waits for exactly this reason.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Confirmați adresa' })).toBeEnabled(),
    );
  });

  /**
   * Task 155 (§12.5.6's task-155 row (4)): a provider registration whose provider did not assert the
   * address holds no password, so its confirmation opens the password step — where the grant the
   * action held is waiting — and never offers a sign-in it has no credential for. The deep link rides
   * to the action, which holds it with the grant.
   */
  it('sends an account confirmed into setup to its password step, carrying the return path', async () => {
    const user = userEvent.setup();
    verify.mockResolvedValue({
      status: 'ok',
      value: { id: '018…', email: EMAIL, status: 'awaiting_setup', heldAccount: null },
      messages: [],
    });
    render(withIntl(<ConfirmEmail token={TOKEN} returnTo="/invitation/tok" />));

    await user.click(screen.getByRole('button', { name: 'Confirmați adresa' }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/register/password'));
    expect(verify).toHaveBeenCalledWith({ token: TOKEN, returnTo: '/invitation/tok' });
    expect(screen.queryByRole('link', { name: 'Mergeți la autentificare' })).not.toBeInTheDocument();
  });
});

/**
 * Task 160: a reader signed in as another account confirms this address. The sign-in the ordinary success
 * offers would be turned away by the gate, to that account's home — so the success names both and offers to
 * switch or to stay, and never the sign-in link.
 */
describe('S-02 · confirm surface, signed in as another account (task 160)', () => {
  const HELD = { email: 'ion.popa@example.md', home: '/home' };

  it.each([['an active account', 'active'], ['an account confirmed into setup', 'awaiting_setup']] as const)(
    'offers to switch or to stay after confirming %s, and nothing else',
    async (_label, status) => {
      const user = userEvent.setup();
      verify.mockResolvedValue({
        status: 'ok',
        value: { id: '018…', email: EMAIL, status, heldAccount: HELD },
        messages: [],
      });
      render(withIntl(<ConfirmEmail token={TOKEN} returnTo="/invitation/tok" />));

      await user.click(screen.getByRole('button', { name: 'Confirmați adresa' }));

      const status_ = await screen.findByRole('status');
      expect(status_).toHaveTextContent('Adresa este confirmată');
      expect(status_).toHaveTextContent(EMAIL);
      expect(status_).toHaveTextContent(HELD.email);
      expect(screen.getByRole('button', { name: `Ieșiți și autentificați-vă ca ${EMAIL}` })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: `Continuați ca ${HELD.email}` })).toHaveAttribute('href', '/home');
      expect(screen.queryByRole('link', { name: 'Mergeți la autentificare' })).not.toBeInTheDocument();
      // Not the grant's password step either: it sits behind the same gate.
      expect(push).not.toHaveBeenCalled();
    },
  );
});

/**
 * Task 308: confirmed in the browser that registered, the action signs in and redirects — which the client meets as a
 * rejection, Next's own (`server-action-reducer.js`), caught by its boundary and here by this one.
 */
class RedirectBoundary extends Component<{ readonly children: ReactNode }, { readonly gone: boolean }> {
  override state = { gone: false };

  static getDerivedStateFromError() {
    return { gone: true };
  }

  override render() {
    return this.state.gone ? <p>gone on</p> : this.props.children;
  }
}

describe('S-02 · confirm surface, in the browser that registered (task 308)', () => {
  it('forgets the address it was waiting for, and lets the redirect through', async () => {
    const user = userEvent.setup();
    // React reports what a boundary catches; the redirect is the expected one here.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    sessionStorage.setItem(PENDING_EMAIL_STORAGE_KEY, EMAIL);
    // With the digest Next puts on every redirect, which is how one is told from a call that never arrived (task 311).
    verify.mockRejectedValue(Object.assign(new Error('NEXT_REDIRECT'), { digest: 'NEXT_REDIRECT;push;/;307;' }));
    render(withIntl(<RedirectBoundary><ConfirmEmail token={TOKEN} /></RedirectBoundary>));

    await user.click(screen.getByRole('button', { name: 'Confirmați adresa' }));

    expect(await screen.findByText('gone on')).toBeInTheDocument();
    expect(sessionStorage.getItem(PENDING_EMAIL_STORAGE_KEY)).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it('keeps the address, and the way to press again, where the browser has no connection (task 311)', async () => {
    const user = userEvent.setup();
    sessionStorage.setItem(PENDING_EMAIL_STORAGE_KEY, EMAIL);
    verify.mockRejectedValue(new TypeError('Failed to fetch'));
    render(withIntl(<ConfirmEmail token={TOKEN} />));

    await user.click(screen.getByRole('button', { name: 'Confirmați adresa' }));

    expect(await screen.findByText('Serverul nu poate fi contactat')).toBeInTheDocument();
    expect(sessionStorage.getItem(PENDING_EMAIL_STORAGE_KEY)).toBe(EMAIL);
    expect(screen.getByRole('button', { name: 'Confirmați adresa' })).toBeEnabled();
  });
});

/** Task 308: the page left open goes on by itself once its address is confirmed, wherever the link was opened. */
describe('S-02 · waiting surface, going on by itself (task 308)', () => {
  it('watches the address it is waiting for, and stops with the page', () => {
    sessionStorage.setItem(PENDING_EMAIL_STORAGE_KEY, EMAIL);
    const { unmount } = render(withIntl(<VerificationPending />));

    expect(watch).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ email: EMAIL }));
    expect(stopWatching).not.toHaveBeenCalled();

    unmount();
    expect(stopWatching).toHaveBeenCalledOnce();
  });

  it('says so and goes on, forgetting the address, once this browser is signed in', () => {
    sessionStorage.setItem(PENDING_EMAIL_STORAGE_KEY, EMAIL);
    render(withIntl(<VerificationPending />));

    act(() => watch.mock.calls[0][0].onSignedIn({ status: 'signed-in', href: '/create-organization', locale: 'ro' }));

    expect(replace).toHaveBeenCalledExactlyOnceWith('/create-organization', { locale: 'ro' });
    expect(screen.getByRole('status')).toHaveTextContent('Adresa este confirmată');
    // Neither the address it no longer waits for, nor the form for one it was never given.
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(sessionStorage.getItem(PENDING_EMAIL_STORAGE_KEY)).toBeNull();
  });

  it('watches nothing where no address is known', () => {
    render(withIntl(<VerificationPending />));

    expect(watch).not.toHaveBeenCalled();
  });
});

describe('S-02 · waiting/resend surface', () => {
  it('states the address the challenge went to, with resend paced by the cooldown', () => {
    sessionStorage.setItem(PENDING_EMAIL_STORAGE_KEY, EMAIL);
    sessionStorage.setItem(RESEND_SENT_AT_STORAGE_KEY, String(Date.now()));
    render(withIntl(<VerificationPending />));

    expect(screen.getByText(EMAIL)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retrimiteți linkul' })).toBeDisabled();
    expect(screen.getByText(/Puteți retrimite peste/)).toBeInTheDocument();
  });

  it('resends once the cooldown has passed, and confirms uniformly (OQ-55)', async () => {
    const user = userEvent.setup();
    resend.mockResolvedValue({ status: 'ok', value: null, messages: [] });
    sessionStorage.setItem(PENDING_EMAIL_STORAGE_KEY, EMAIL);
    // A sentAt far in the past: the cooldown has long expired.
    sessionStorage.setItem(RESEND_SENT_AT_STORAGE_KEY, '0');
    render(withIntl(<VerificationPending />));

    await user.click(screen.getByRole('button', { name: 'Retrimiteți linkul' }));

    await waitFor(() => expect(resend).toHaveBeenCalledWith({ email: EMAIL }));
    // The confirmation reveals nothing the uniform 202 does not.
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('Dacă adresa are un cont care așteaptă confirmarea');
  });

  it('degrades to the resend form when no address is known', async () => {
    const user = userEvent.setup();
    resend.mockResolvedValue({ status: 'ok', value: null, messages: [] });
    render(withIntl(<VerificationPending />));

    const field = screen.getByLabelText('Adresa de e-mail');
    await user.type(field, EMAIL);
    await user.click(screen.getByRole('button', { name: 'Trimiteți linkul' }));

    await waitFor(() => expect(resend).toHaveBeenCalledWith({ email: EMAIL }));
    // The address is remembered, so the screen converges to the waiting state.
    await waitFor(() => expect(screen.getByText(EMAIL)).toBeInTheDocument());
  });
});
