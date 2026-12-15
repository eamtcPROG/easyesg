import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { ReauthenticationDialogue } from './reauthentication-dialogue';

/** The page is older than the release it asks: the form's file is gone, and the import is refused. */
vi.mock('./reauthentication-body', () => {
  throw new Error('the chunk is gone');
});
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

/**
 * The dialogue with no form to show (task 276.1; `architecture.md` §12.5.6's task-276 row (3)): the session has ended
 * and answers may be waiting, so it still opens, says why it cannot ask for the password, and keeps the artboard's
 * second way out — which needs nothing fetched.
 */
describe('ReauthenticationDialogue, its form not to be had', () => {
  it('opens on what happened, another try, and signing out to finish later', async () => {
    render(
      <NextIntlClientProvider locale="ro" messages={ro}>
        <ReauthenticationDialogue
          open
          account={{ id: 'a', email: 'ana@example.md', remembered: false }}
          organizationId={null}
          explanation="Your session ended."
          returnTo="/reports/r/b3"
          onResumed={() => undefined}
        />
      </NextIntlClientProvider>,
    );
    expect(await screen.findByRole('dialog', { name: ro.identity.reauthenticate.title })).toHaveTextContent('Your session ended.');
    expect(screen.getByText(ro.forms.onDemand.unavailable.title)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ro.forms.onDemand.unavailable.action })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ro.identity.reauthenticate.signOut })).toBeInTheDocument();
  });
});
