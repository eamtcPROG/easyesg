import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { AccountRail } from './account-rail';
import { workspaceSectionsFor } from './workspace-sections';

/**
 * The account pages' rail — its two halves, their order, their names, and which destination is current.
 *
 * **Exact ordered lists, per half**, for `workspace-navigation.spec.tsx`'s reason: a per-item check passes when a
 * destination appears, swaps or crosses the rule, and each of those is a way this rail can go wrong. The halves are
 * read through their landmarks, so a destination drawn in the wrong half fails too.
 */
const nav = vi.hoisted(() => ({ pathname: '/account' }));

vi.mock('@/i18n/navigation', () => ({
  // Forwards the rest of its props — the real `Link` does, and `aria-current` is among them.
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  } & Record<string, unknown>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
  usePathname: () => nav.pathname,
}));

/** An Organization Administrator's rail — every section open, which the set, order and current cases read. */
const ADMINISTERING = workspaceSectionsFor({ administers: true, organizationType: null, throughMonitor: false });

const withIntl = (node: React.ReactNode) => (
  <NextIntlClientProvider locale="ro" messages={{ chrome: ro.chrome }}>
    {node}
  </NextIntlClientProvider>
);

const linksIn = (landmark: string) =>
  within(screen.getByRole('navigation', { name: landmark }))
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')] as const);

const current = () => screen.queryAllByRole('link', { current: 'page' }).map((link) => link.textContent);

beforeEach(() => {
  nav.pathname = '/account';
});

describe('the account rail', () => {
  it('draws the workspace sections above the rule, under the band’s own name', () => {
    render(withIntl(<AccountRail sections={ADMINISTERING} />));

    // The band's set and order, and its accessible name — the rail is the workspace tier on these screens, and
    // `choose-organization.spec.ts` navigates by that name from S-28.
    expect(linksIn('Secțiunile organizației')).toEqual([
      ['Acasă', '/home'],
      ['Rapoarte', '/reports'],
      ['Entități', '/entities'],
      ['Organizația', '/organization'],
      ['Utilizatori și acces', '/organization/users'],
    ]);
  });

  it('draws the organization and its users locked for a member who does not administer it, as the band does', () => {
    render(withIntl(<AccountRail sections={workspaceSectionsFor({ administers: false, organizationType: null, throughMonitor: false })} />));

    // Task 173, at the rail: the same two sections locked, the rest still links — read through the landmark, so a
    // locked row that slipped into the account's half fails too.
    const workspace = within(screen.getByRole('navigation', { name: 'Secțiunile organizației' }));
    expect(
      workspace
        .getAllByRole('link')
        .filter((link) => link.getAttribute('aria-disabled') === 'true')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Organizația (doar pentru administratorii organizației)', null],
      ['Utilizatori și acces (doar pentru administratorii organizației)', null],
    ]);
    expect(
      workspace
        .getAllByRole('link')
        .filter((link) => link.hasAttribute('href'))
        .map((link) => link.textContent),
    ).toEqual(['Acasă', 'Rapoarte', 'Entități']);
  });

  it('draws Profile then Credentials below it, under the account menu’s name', () => {
    render(withIntl(<AccountRail sections={ADMINISTERING} />));

    expect(linksIn('Contul dumneavoastră')).toEqual([
      ['Profil', '/account'],
      ['Credențiale', '/account/credentials'],
    ]);
  });

  it('marks Profile on S-27, and only Profile', () => {
    render(withIntl(<AccountRail sections={ADMINISTERING} />));

    expect(current()).toEqual(['Profil']);
  });

  it('marks Credentials on S-28, and only Credentials', () => {
    nav.pathname = '/account/credentials';

    render(withIntl(<AccountRail sections={ADMINISTERING} />));

    // An exact match, so `/account` being a prefix of this address does not mark Profile as well.
    expect(current()).toEqual(['Credențiale']);
  });
});
