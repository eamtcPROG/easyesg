import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { signOutAction } from '../actions/actions';
import { SignOut } from './sign-out';

/** The way out of a screen nobody can navigate from, pressed with no connection (task 311): it stays, and says so. */
vi.mock('../actions/actions', () => ({ signOutAction: vi.fn() }));

it('stays and says the reader is still signed in where the browser has no connection', async () => {
  vi.mocked(signOutAction).mockRejectedValue(new TypeError('Failed to fetch'));
  render(
    <NextIntlClientProvider locale="ro" messages={{ chrome: ro.chrome }}>
      <SignOut label="Leave" />
    </NextIntlClientProvider>,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Leave' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(ro.chrome.signOut.unreachable.body);
  expect(screen.getByRole('button', { name: 'Leave' })).toBeInTheDocument();
});
