import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import type { SupportAccessRequest } from '@easyesg/contracts';
import { formats } from '@/i18n/formats';
import ro from '@/messages/ro.json';
import { RequestCard } from './request-card';

vi.mock('../../../actions/actions', () => ({
  grantSupportAccessAction: vi.fn(),
  declineSupportAccessAction: vi.fn(),
  endSupportAccessAction: vi.fn(),
}));

const REQUEST = {
  id: 'request-1',
  requesterEmail: 'operator@easyesg.example',
  ticketReference: 'SR-000001',
  reason: 'Totalul din B3 nu corespunde.',
  lapsesAt: 1_787_000_000_000,
} as SupportAccessRequest;

const WORDS = ro.supportAccess;

const card = (startsOpen: boolean) => (
  <NextIntlClientProvider
    locale="ro"
    messages={{ supportAccess: ro.supportAccess }}
    formats={formats}
    timeZone="Europe/Chisinau"
  >
    <RequestCard request={REQUEST} startsOpen={startsOpen} />
  </NextIntlClientProvider>
);

/** The card a support request waits in (tasks 67.9, 288; UX-86, UX-124). */
describe('a request waiting for an answer', () => {
  it('says who asks, against which ticket and why, with both answers in view', () => {
    render(card(true));

    expect(screen.getByRole('region', { name: /operator@easyesg\.example/u })).toBeVisible();
    expect(screen.getByText('SR-000001')).toBeVisible();
    expect(screen.getByText('Totalul din B3 nu corespunde.')).toBeVisible();
    expect(screen.getByRole('button', { name: WORDS.awaiting.grant })).toBeVisible();
    expect(screen.getByRole('button', { name: WORDS.awaiting.decline })).toBeVisible();
  });

  it('folds to the line that says who asks, and opens again', async () => {
    render(card(true));
    const fold = screen.getByRole('button', { name: WORDS.awaiting.details });

    await userEvent.click(fold);
    expect(fold).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: WORDS.awaiting.grant })).toBeNull();
    expect(screen.getByRole('region', { name: /operator@easyesg\.example/u })).toBeVisible();

    await userEvent.click(fold);
    expect(screen.getByRole('button', { name: WORDS.awaiting.grant })).toBeInTheDocument();
  });

  it('follows the window until the reader says otherwise, and then keeps what they chose', async () => {
    const { rerender } = render(card(false));
    const fold = screen.getByRole('button', { name: WORDS.awaiting.details });
    expect(fold).toHaveAttribute('aria-expanded', 'false');

    rerender(card(true));
    expect(fold).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(fold);
    rerender(card(false));
    rerender(card(true));
    expect(fold).toHaveAttribute('aria-expanded', 'false');
  });

  it('offers no way to dismiss it', () => {
    render(card(true));

    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
});
