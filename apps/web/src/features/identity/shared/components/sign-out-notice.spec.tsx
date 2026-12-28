import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnsentWorkProvider } from '@/client/unsent-work/unsent-work';
import { formats } from '@/i18n/formats';
import ro from '@/messages/ro.json';
import { signOutAction } from '../actions/actions';
import { SignOutNotice } from './sign-out-notice';
import { SignOutProvider, useSignOut } from './sign-out-provider';

/**
 * The frame's sign-out pressed with no connection (task 311). The control that asked has closed by the time it is known,
 * so what is pinned is the screen beneath: it stays, it says the reader is still signed in, and the next press is sent.
 */
vi.mock('../actions/actions', () => ({ signOutAction: vi.fn() }));

const words = ro.chrome.signOut.unreachable;

function Leave() {
  const { requestSignOut } = useSignOut();
  return (
    <button type="button" onClick={requestSignOut}>
      Leave
    </button>
  );
}

const draw = () =>
  render(
    <NextIntlClientProvider
      locale="ro"
      timeZone="Europe/Chisinau"
      formats={formats}
      messages={{ chrome: ro.chrome, forms: ro.forms }}
    >
      <UnsentWorkProvider>
        <SignOutProvider>
          <SignOutNotice />
          <Leave />
          <input aria-label="note" defaultValue="" />
        </SignOutProvider>
      </UnsentWorkProvider>
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  vi.mocked(signOutAction).mockReset();
});

describe('SignOutNotice', () => {
  it('keeps the screen and says the reader is still signed in where the browser has no connection', async () => {
    vi.mocked(signOutAction).mockRejectedValue(new TypeError('Failed to fetch'));
    draw();
    await userEvent.type(screen.getByLabelText('note'), 'typed');
    await userEvent.click(screen.getByRole('button', { name: 'Leave' }));

    expect(await screen.findByText(words.title)).toBeInTheDocument();
    expect(screen.getByText(words.body)).toBeInTheDocument();
    expect(screen.getByLabelText('note')).toHaveValue('typed');
  });

  it('sends the next press, and takes the last one’s message away', async () => {
    vi.mocked(signOutAction)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockReturnValueOnce(new Promise(() => undefined));
    draw();
    await userEvent.click(screen.getByRole('button', { name: 'Leave' }));
    await screen.findByText(words.title);
    await userEvent.click(screen.getByRole('button', { name: 'Leave' }));

    expect(signOutAction).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByText(words.title)).toBeNull());
  });
});
