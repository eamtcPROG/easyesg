import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchChange } from '~/shared/search-change';
import { addressAfter } from '~/test/address-after';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import type { SupportRequestsSearch } from '../../tools/support-requests-search';
import { SupportRequests } from './support-requests';

/**
 * A-22's two lists (task 196): the one the address names is the one composed, so the other is never read — an operator
 * holding one of the two permissions is refused only the list they opened — and the choice is written to the address.
 */
vi.mock('../requests/section/support-requests-section', () => ({ SupportRequestsSection: () => <p>requests</p> }));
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
  it('opens on the requests alone, and writes the other list to the address', async () => {
    const from: SupportRequestsSearch = { status: 'open', page: 2 };
    renderScreen(from);
    expect(screen.getByText('requests')).toBeTruthy();
    expect(screen.queryByText('records')).toBeNull();

    await userEvent.click(screen.getByRole('radio', { name: words.data }));
    expect(addressAfter({ from, asked: onSearchChange })).toEqual({ view: 'data' });
  });

  it('opens on the data requests alone where the address says so', () => {
    renderScreen({ view: 'data' });
    expect(screen.getByText('records')).toBeTruthy();
    expect(screen.queryByText('requests')).toBeNull();
    expect(screen.getByRole<HTMLInputElement>('radio', { name: words.data }).checked).toBe(true);
  });
});
