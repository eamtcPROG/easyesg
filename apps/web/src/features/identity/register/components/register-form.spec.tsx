import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LEGAL_VERSIONS_IN_FORCE } from '@easyesg/i18n';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { PENDING_EMAIL_STORAGE_KEY } from '../../shared/tools/constants';
import { registerAction } from '../actions/actions';
import { RegisterForm } from './register-form';

/**
 * S-01's register surface, against the REAL Romanian catalogue — the source locale is what the
 * keys are typed from, so a missing key fails here as an empty render rather than shipping.
 *
 * The server action and the router are the two seams mocked: the action because `use server`
 * modules import `server-only` (a build error in a client bundle, a throw here), the router
 * because navigation is Next's, not this form's.
 */
const push = vi.fn();

vi.mock('../actions/actions', () => ({
  registerAction: vi.fn(),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push }),
}));

const action = vi.mocked(registerAction);

const renderForm = () =>
  render(
    <NextIntlClientProvider
      locale="ro"
      messages={{ identity: ro.identity, chrome: ro.chrome, forms: ro.forms }}
    >
      <RegisterForm />
    </NextIntlClientProvider>,
  );

/** The acceptance's accessible name — the label, its two links' text included (task 195). */
const ACCEPTANCE = /Am citit și accept Termenii și condițiile și Politica de confidențialitate/;

const VALID_EMAIL = 'ana.rusu@brutaria-lina.md';
const VALID_PASSWORD = 'Parola123!';

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});

describe('S-01 · register form', () => {
  it('displays the password policy before entry and answers it while typing (S-02 §5)', async () => {
    const user = userEvent.setup();
    renderForm();

    // Before entry: every requirement visible, none met.
    const list = screen.getAllByRole('list')[0];
    expect(list).toHaveTextContent('Între 8 și 128 de caractere');
    expect(screen.getAllByText(/încă neîndeplinit/)).toHaveLength(5);

    await user.type(screen.getByLabelText('Parolă'), VALID_PASSWORD);
    await waitFor(() => expect(screen.getAllByText(/— îndeplinit/)).toHaveLength(5));
  });

  it('enforces the policy on entry: no request leaves while a requirement is unmet', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText('Prenume'), 'Ana');
    await user.type(screen.getByLabelText('Nume de familie'), 'Popescu');
    await user.type(screen.getByLabelText('E-mail de serviciu'), VALID_EMAIL);
    await user.type(screen.getByLabelText('Parolă'), 'parola123!'); // no uppercase
    await user.click(screen.getByRole('button', { name: 'Creați contul' }));

    expect(action).not.toHaveBeenCalled();
    // The three-part message inline, and the UX-111 summary linking to the field.
    const summary = await screen.findByRole('alert');
    expect(summary).toHaveTextContent('Câteva câmpuri au nevoie de atenție');
    // The link resolves to the field's OWN id — see sign-in-form.spec.tsx: the agreement is the
    // property under test, not the literal the two sides used to be kept equal by hand.
    const passwordFieldId = screen.getByLabelText('Parolă').id;
    expect(passwordFieldId).not.toBe('');
    expect(summary.querySelector(`a[href="#${passwordFieldId}"]`)).not.toBeNull();
  });

  // 182/6: `required` admits a part of spaces, so this is the shared rule speaking — the one the API
  // registers by — and nothing leaves until both parts hold a visible character.
  it.each([
    ['Prenume', 'Nume de familie'],
    ['Nume de familie', 'Prenume'],
  ])('refuses a %s of spaces inline, and sends nothing', async (blank, filled) => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText(blank), '   ');
    await user.type(screen.getByLabelText(filled), 'Ana');
    await user.type(screen.getByLabelText('E-mail de serviciu'), VALID_EMAIL);
    await user.type(screen.getByLabelText('Parolă'), VALID_PASSWORD);
    await user.click(screen.getByRole('checkbox', { name: ACCEPTANCE }));
    await user.click(screen.getByRole('button', { name: 'Creați contul' }));

    expect(action).not.toHaveBeenCalled();
    const summary = await screen.findByRole('alert');
    expect(within(summary).getAllByText(ro.identity.register.nameBlank)).toHaveLength(1);
    expect(screen.getByLabelText(blank)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(filled)).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('submits, stores the address for the S-02 challenge and exits to /verify', async () => {
    const user = userEvent.setup();
    action.mockResolvedValue({
      status: 'ok',
      value: { id: '01890000-0000-7000-8000-000000000000', email: VALID_EMAIL, status: 'unverified' },
      messages: [],
    });
    renderForm();

    await user.type(screen.getByLabelText('Prenume'), 'Ana');
    await user.type(screen.getByLabelText('Nume de familie'), 'Popescu');
    await user.type(screen.getByLabelText('E-mail de serviciu'), VALID_EMAIL);
    await user.type(screen.getByLabelText('Parolă'), VALID_PASSWORD);
    await user.click(screen.getByRole('checkbox', { name: ACCEPTANCE }));
    await user.click(screen.getByRole('button', { name: 'Creați contul' }));

    await waitFor(() =>
      expect(action).toHaveBeenCalledWith({
        givenName: 'Ana',
        familyName: 'Popescu',
        email: VALID_EMAIL,
        password: VALID_PASSWORD,
        // The versions this page displayed — the release's — and not the checkbox's flag (task 195).
        legalVersions: LEGAL_VERSIONS_IN_FORCE,
        invitationToken: undefined,
      }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith('/verify'));
    expect(sessionStorage.getItem(PENDING_EMAIL_STORAGE_KEY)).toBe(VALID_EMAIL);
  });

  it('renders a 409 problem as received, with sign-in as the way out (OQ-53)', async () => {
    const user = userEvent.setup();
    action.mockResolvedValue({
      status: 'problem',
      problem: {
        type: 'https://easyesg.md/problems/conflict',
        status: 409,
        title: 'Intră în conflict cu datele existente',
        detail: 'Există deja un cont pentru această adresă…',
      },
    });
    renderForm();

    // Before the refusal: the standing footer prompt is the screen's one sign-in link.
    expect(screen.getAllByRole('link', { name: 'Autentificați-vă' })).toHaveLength(1);

    await user.type(screen.getByLabelText('Prenume'), 'Ana');
    await user.type(screen.getByLabelText('Nume de familie'), 'Popescu');
    await user.type(screen.getByLabelText('E-mail de serviciu'), VALID_EMAIL);
    await user.type(screen.getByLabelText('Parolă'), VALID_PASSWORD);
    await user.click(screen.getByRole('checkbox', { name: ACCEPTANCE }));
    await user.click(screen.getByRole('button', { name: 'Creați contul' }));

    const callout = await screen.findByRole('alert');
    // The API's resolved wording verbatim — the screen never re-derives it from a slug.
    expect(callout).toHaveTextContent('Intră în conflict cu datele existente');
    expect(callout).toHaveTextContent('Există deja un cont pentru această adresă…');
    // And after it: still exactly one, now the callout's. The count is the assertion in both
    // directions — the standing prompt offers the same destination under the same name, so it
    // steps aside rather than doubling it, and a change that suppressed it always would fail the
    // check above.
    expect(screen.getAllByRole('link', { name: 'Autentificați-vă' })).toHaveLength(1);
    expect(within(callout).getByRole('link', { name: 'Autentificați-vă' })).toBeVisible();
    expect(push).not.toHaveBeenCalled();
  });

  it('keeps what was typed where the browser has no connection (task 311)', async () => {
    const user = userEvent.setup();
    action.mockRejectedValue(new TypeError('Failed to fetch'));
    renderForm();

    await user.type(screen.getByLabelText('Prenume'), 'Ana');
    await user.type(screen.getByLabelText('Nume de familie'), 'Popescu');
    await user.type(screen.getByLabelText('E-mail de serviciu'), VALID_EMAIL);
    await user.type(screen.getByLabelText('Parolă'), VALID_PASSWORD);
    await user.click(screen.getByRole('checkbox', { name: ACCEPTANCE }));
    await user.click(screen.getByRole('button', { name: 'Creați contul' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Serverul nu poate fi contactat');
    expect(screen.getByLabelText('Prenume')).toHaveValue('Ana');
    expect(screen.getByLabelText('E-mail de serviciu')).toHaveValue(VALID_EMAIL);
  });

  it('explains an unreachable API from the bundled catalogue (OQ-43)', async () => {
    const user = userEvent.setup();
    action.mockResolvedValue({ status: 'unreachable' });
    renderForm();

    await user.type(screen.getByLabelText('Prenume'), 'Ana');
    await user.type(screen.getByLabelText('Nume de familie'), 'Popescu');
    await user.type(screen.getByLabelText('E-mail de serviciu'), VALID_EMAIL);
    await user.type(screen.getByLabelText('Parolă'), VALID_PASSWORD);
    await user.click(screen.getByRole('checkbox', { name: ACCEPTANCE }));
    await user.click(screen.getByRole('button', { name: 'Creați contul' }));

    const callout = await screen.findByRole('alert');
    expect(callout).toHaveTextContent('Serverul nu poate fi contactat');
    expect(callout).toHaveTextContent('Verificați-vă conexiunea la internet');
  });

  // Task 195 (FR-205 AC-8): the account is created only once the box is ticked — refused inline and in the summary,
  // as a missing name is, and never as a silent refusal to submit.
  it('sends nothing until the acceptance is ticked, and says so beside the box and in the summary', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText('Prenume'), 'Ana');
    await user.type(screen.getByLabelText('Nume de familie'), 'Popescu');
    await user.type(screen.getByLabelText('E-mail de serviciu'), VALID_EMAIL);
    await user.type(screen.getByLabelText('Parolă'), VALID_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Creați contul' }));

    expect(action).not.toHaveBeenCalled();
    const summary = await screen.findByRole('alert');
    expect(within(summary).getAllByText(ro.identity.legalAcceptance.missing)).toHaveLength(1);
    expect(screen.getByRole('checkbox', { name: ACCEPTANCE })).toHaveAttribute('aria-invalid', 'true');
  });

  // Owner, 23 Oct 2026: a reader who stops to read a document keeps what they typed here — and the sentence says so.
  it('names each document it accepts as a link to that document, opening in a new tab', () => {
    renderForm();
    const label = screen.getByRole('checkbox', { name: ACCEPTANCE }).closest('label');
    expect(label).not.toBeNull();
    const terms = within(label as HTMLElement).getByRole('link', { name: 'Termenii și condițiile' });
    const privacy = within(label as HTMLElement).getByRole('link', { name: 'Politica de confidențialitate' });
    expect(terms).toHaveAttribute('href', '/legal/terms');
    expect(privacy).toHaveAttribute('href', '/legal/privacy');
    for (const link of [terms, privacy]) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener');
    }
    expect(label).toHaveTextContent('(se deschid într-o filă nouă)');
  });
});
