import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { AccountCompactMenu } from './account-compact-menu';

/**
 * The account pages' menu on a phone (task 289). jsdom applies no media query, so what is pinned here is what the menu
 * holds and that it closes once it has been used; that it stands in for the rail and never beside it is
 * `e2e/web/profile.spec.ts`'s, at a phone's width.
 */
const nav = vi.hoisted(() => ({ pathname: '/account' }));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
  usePathname: () => nav.pathname,
}));

const menu = () => (
  <NextIntlClientProvider locale="ro" messages={{ chrome: ro.chrome }}>
    <AccountCompactMenu />
  </NextIntlClientProvider>
);

const words = ro.chrome.accountMenu;
const disclosure = () => screen.getByRole('group');

beforeEach(() => {
  nav.pathname = '/account';
});

describe('AccountCompactMenu', () => {
  it('names the page the reader is on, and holds the two account pages alone', () => {
    const { container } = render(menu());

    expect(container.querySelector('summary')).toHaveTextContent(words.profile);
    const landmark = screen.getByRole('navigation', { name: words.label });
    const links = [...landmark.querySelectorAll('a')].map((link) => [link.textContent, link.getAttribute('href')]);
    expect(links).toEqual([
      [words.profile, '/account'],
      [words.credentials, '/account/credentials'],
    ]);
    expect(within(landmark).getByText(words.profile, { selector: 'a' })).toHaveAttribute('aria-current', 'page');
  });

  it('closes once it has taken the reader to the other page', () => {
    const { container, rerender } = render(menu());
    disclosure().setAttribute('open', '');

    nav.pathname = '/account/credentials';
    rerender(menu());

    expect(container.querySelector('summary')).toHaveTextContent(words.credentials);
    expect(disclosure()).not.toHaveAttribute('open');
  });
});
