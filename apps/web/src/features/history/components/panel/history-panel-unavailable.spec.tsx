import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { HISTORY_SUBJECT } from '@/client/history/history-subject';
import ro from '@/messages/ro.json';
import { HistoryPanel } from './history-panel';

/** The entries' own file cannot be had: the connection dropped at the press, or the page is older than the release. */
vi.mock('../entries/section/history-entries', () => {
  throw new Error('the chunk is gone');
});

/** S-12 with its entries not to be had (task 276.1) — the panel's own *could not be loaded*, with its way to try again. */
describe('HistoryPanel, its entries not to be had', () => {
  it('says the history could not be loaded, and offers another try', async () => {
    render(
      <NextIntlClientProvider locale="ro" messages={ro}>
        <HistoryPanel
          request={{ subject: { kind: HISTORY_SUBJECT.ORGANIZATION }, naming: 'Brutăria Lina SRL' }}
          onClose={() => undefined}
          organizationId="o-1"
          readerAccountId="a-1"
        />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole('dialog', { name: ro.history.title })).toHaveTextContent(ro.history.loading);
    expect(await screen.findByText(ro.history.unreachable.title)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ro.history.unreachable.action })).toBeInTheDocument();
  });
});
