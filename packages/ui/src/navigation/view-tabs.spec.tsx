import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BADGE_TONE } from '../primitives/badge-vocabulary';
import type { NavLinkComponent } from './nav-link';
import { ViewTabs } from './view-tabs';

/** What a row of views promises: addresses in a named navigation, one of them the page the reader is on. */
const TABS = [
  { key: 'accounts', href: '/accounts', name: 'Accounts' },
  { key: 'log', href: '/accounts?view=log', name: 'System log' },
] as const;

describe('ViewTabs', () => {
  it('is a named navigation of links, in the order given', () => {
    render(<ViewTabs label="Views" tabs={TABS} current="accounts" />);

    expect(screen.getByRole('navigation', { name: 'Views' })).toBeInTheDocument();
    expect(screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Accounts', '/accounts'],
      ['System log', '/accounts?view=log'],
    ]);
  });

  it('marks the view the reader is on, and none where the address is none of them', () => {
    const { rerender } = render(<ViewTabs label="Views" tabs={TABS} current="log" />);
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('System log');

    rerender(<ViewTabs label="Views" tabs={TABS} current={null} />);
    expect(screen.queryAllByRole('link', { current: 'page' })).toHaveLength(0);
  });

  it('says how many wait in a view beside its name', () => {
    render(
      <ViewTabs
        label="Views"
        tabs={[{ ...TABS[0], badge: { tone: BADGE_TONE.WAITING, count: 2, label: '2 waiting' } }]}
        current="accounts"
      />,
    );
    expect(screen.getByRole('link', { name: /Accounts.*2 waiting/ })).toBeInTheDocument();
  });

  it('takes the application’s own link', () => {
    const Link: NavLinkComponent = ({ href, children, ...rest }) => (
      <a href={`/ro${href}`} {...rest}>
        {children}
      </a>
    );
    render(<ViewTabs label="Views" tabs={TABS} current="accounts" linkComponent={Link} />);
    expect(screen.getByRole('link', { name: 'Accounts' })).toHaveAttribute('href', '/ro/accounts');
  });
});
