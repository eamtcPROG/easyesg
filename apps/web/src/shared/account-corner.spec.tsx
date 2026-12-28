import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { AccountCorner } from './account-corner';

/**
 * The account corner's sign-out (task 311): the press is handed to the frame and the menu goes. It used to stay open, which
 * nothing showed while every sign-out left the page — one that could not be sent stood behind it, and the next press only
 * closed it.
 */
const requestSignOut = vi.hoisted(() => vi.fn());
vi.mock('@/features/identity/shared/components/sign-out-provider', () => ({
  useSignOut: () => ({ requestSignOut }),
}));
vi.mock('@/features/appearance/components/appearance-provider', () => ({
  useAppearance: () => ({ appearance: 'light', choose: vi.fn() }),
}));
vi.mock('./use-locale-names', () => ({ useLocaleNames: () => ({ locale: 'ro', locales: [] }) }));
vi.mock('./help-centre-link', () => ({ HelpCentreLink: () => <a href="/help">help</a> }));
vi.mock('./support-link', () => ({ SupportLink: () => <a href="/help/contact">support</a> }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/account">{children}</a>,
  usePathname: () => '/home',
}));
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useSearchParams: () => new URLSearchParams(),
}));

it('asks the frame for the sign-out once, and closes', async () => {
  const user = userEvent.setup();
  render(
    <NextIntlClientProvider locale="ro" messages={{ chrome: ro.chrome }}>
      <AccountCorner email="ana@example.md" displayName="Ana Popescu" monogram="AP" />
    </NextIntlClientProvider>,
  );
  await user.click(screen.getByRole('button', { name: /Ana Popescu/ }));
  await user.click(await screen.findByRole('menuitem', { name: ro.chrome.accountMenu.signOut }));

  expect(requestSignOut).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
});
