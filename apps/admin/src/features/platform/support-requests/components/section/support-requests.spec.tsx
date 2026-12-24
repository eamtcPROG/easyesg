import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'use-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchChange } from '~/shared/search-change';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import type { SupportRequestsSearch } from '../../tools/support-requests-search';
import { SupportRequests } from './support-requests';

/**
 * A-22's two lists (task 196): the one the address names is the one composed, so the other is never read — an operator
 * holding one of the two permissions is refused only the list they opened — and each tab is the other list's address,
 * beneath the open one's own title (task 294).
 */
vi.mock('../requests/section/support-requests-section', () => ({ SupportRequestsSection: () => <p>requests</p> }));
vi.mock('~/shared/console-link', () => ({
  ConsoleLink: ({ href, children, ...rest }: { readonly href: string; readonly children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('../records/section/data-requests-section', () => ({ DataRequestsSection: () => <p>records</p> }));

const words = ro.platform.supportRequests.views;
const onSearchChange = vi.fn<SearchChange<SupportRequestsSearch>>();

const renderScreen = (search: SupportRequestsSearch) =>
  render(
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <SupportRequests search={search} onSearchChange={onSearchChange} />
    </IntlProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe('A-22, the screen', () => {
  it('opens on the requests alone, and the other tab is the other list’s address', () => {
    renderScreen({ status: 'open', page: 2 });
    expect(screen.getByText('requests')).toBeTruthy();
    expect(screen.queryByText('records')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(ro.platform.supportRequests.title);
    expect(screen.getByRole('link', { name: words.requests }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: words.data }).getAttribute('href')).toBe('/support-requests?view=data');
  });

  it('opens on the data requests alone where the address says so', () => {
    renderScreen({ view: 'data' });
    expect(screen.getByText('records')).toBeTruthy();
    expect(screen.queryByText('requests')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(ro.platform.dataRequests.title);
    expect(screen.getByRole('link', { name: words.data }).getAttribute('aria-current')).toBe('page');
  });
});
