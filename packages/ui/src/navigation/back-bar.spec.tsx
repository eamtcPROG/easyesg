import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BackBar } from './back-bar';
import { Breadcrumb } from './breadcrumb';
import type { NavLinkComponent } from './nav-link';

/** The bar's own guarantees (task 286); what the trail promises is `breadcrumb.spec.tsx`'s. */
const TRAIL = <Breadcrumb label="Breadcrumb" trail={[{ href: '/reports', label: 'Reports' }]} current="New report" />;

describe('BackBar', () => {
  it('names where Back leads, once, whatever short word is drawn', () => {
    render(<BackBar href="/reports" text="Back" label="Back to Reports" breadcrumb={TRAIL} />);

    // The visible word is hidden from the name, so a screen reader does not hear "Back Back to Reports".
    const back = screen.getByRole('link', { name: 'Back to Reports' });
    expect(back).toHaveAttribute('href', '/reports');
    expect(back).toHaveTextContent('Back');
  });

  it('puts the way back before the trail', () => {
    render(<BackBar href="/reports" text="Back" label="Back to Reports" breadcrumb={TRAIL} />);

    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/reports', '/reports']);
    expect(screen.getAllByRole('link')[0]).toHaveAccessibleName('Back to Reports');
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('New report');
  });

  it('leads back through the app’s own link', () => {
    const Routed: NavLinkComponent = ({ href, children, ...rest }) => (
      <a href={`/ro${href}`} {...rest}>
        {children}
      </a>
    );
    render(<BackBar href="/reports" text="Back" label="Back to Reports" breadcrumb={TRAIL} linkComponent={Routed} />);

    expect(screen.getByRole('link', { name: 'Back to Reports' })).toHaveAttribute('href', '/ro/reports');
  });
});
