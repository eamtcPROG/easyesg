import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { IntlProvider } from 'use-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConsoleSupportRequest } from '@easyesg/contracts';
import { MAIN_CONTENT_ID } from '@easyesg/ui';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { MemberExportDialog } from './member-export-dialog';

/**
 * The export over a mocked wire (task 198; `architecture.md` §12.5.6's task-198 row). Under test is what the api cannot
 * see: that the operator is told what the file leaves out, that a request sent signed out waits for their word, that the
 * file is saved only where one was made, and that a refusal leaves them where they were.
 */
const mocks = vi.hoisted(() => ({ make: vi.fn(), save: vi.fn() }));

vi.mock('../../../queries/data-subject-requests', () => ({
  DATA_SUBJECT_REQUESTS_QUERY_KEY: ['admin', 'data-subject-requests'],
  exportMemberData: mocks.make,
}));
vi.mock('../../../tools/save-member-export', () => ({ saveMemberExport: mocks.save }));

const { export: words, categories, unconfirmed } = ro.platform.dataRequests;

const REQUEST: ConsoleSupportRequest = {
  id: 'a1',
  reference: 'SR-000198',
  title: 'Vreau o copie a datelor mele',
  status: 'open',
  changedAt: Date.UTC(2026, 11, 14),
  topic: 'access',
  senderName: 'Ana Rusu',
  organizationName: 'Lactis SRL',
  sentAt: Date.UTC(2026, 11, 14),
  sentSignedIn: true,
};

const MADE = { id: 'record-1', reference: 'SR-000198', fileName: 'easyesg-SR-000198.json', file: {} };

/** The list as it is: the row that opened the export is left behind once the file is made. */
function Opener({ request, onExported }: { readonly request: ConsoleSupportRequest; readonly onExported: () => void }) {
  const [state, setState] = useState<'closed' | 'open' | 'exported'>('closed');
  return (
    <main id={MAIN_CONTENT_ID} tabIndex={-1}>
      {state === 'exported' ? null : (
        <button type="button" onClick={() => setState('open')}>
          opener
        </button>
      )}
      {state === 'open' ? (
        <MemberExportDialog
          request={request}
          onClose={() => setState('closed')}
          onExported={() => {
            setState('exported');
            onExported();
          }}
        />
      ) : null}
    </main>
  );
}

const open = async (request: Partial<ConsoleSupportRequest> = {}) => {
  const onExported = vi.fn();
  render(
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={new QueryClient()}>
        <Opener request={{ ...REQUEST, ...request }} onExported={onExported} />
      </QueryClientProvider>
    </IntlProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'opener' }));
  return { onExported, dialog: await screen.findByRole('dialog', { name: words.title }) };
};

const submit = () => userEvent.click(screen.getByRole('button', { name: words.submit }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.make.mockResolvedValue({ status: 'ok', value: MADE, messages: [] });
});

describe('exporting a requester’s account data (task 198)', () => {
  it('says what the file holds and leaves out, then sends the reference alone and saves what came back', async () => {
    const { dialog, onExported } = await open();
    expect(within(dialog).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      categories.profile,
      categories.memberships,
      categories.change_history,
    ]);
    expect(within(dialog).getByText(words.withheld)).toBeTruthy();
    expect(within(dialog).getByText(words.reply)).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();

    await submit();
    await waitFor(() => expect(onExported).toHaveBeenCalledOnce());
    expect(mocks.make.mock.calls.map(([body]) => body as unknown)).toEqual([{ reference: 'SR-000198' }]);
    expect(mocks.save.mock.calls).toEqual([[MADE]]);
    await waitFor(() => expect(document.activeElement?.id).toBe(MAIN_CONTENT_ID));
  });

  it('waits for the operator’s word where the request was sent signed out', async () => {
    const { onExported } = await open({ sentSignedIn: false, organizationName: null });
    expect(screen.getByText(unconfirmed.title)).toBeTruthy();
    await submit();
    expect(await screen.findByText(words.unconfirmed.missing)).toBeTruthy();
    expect(mocks.make).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('checkbox', { name: unconfirmed.confirm }));
    await submit();
    await waitFor(() => expect(onExported).toHaveBeenCalledOnce());
  });

  it('says a refusal in the api’s words, saves nothing and stays open', async () => {
    const detail = 'Pe platformă nu mai există un cont pentru expeditorul acestei solicitări.';
    mocks.make.mockResolvedValue({
      status: 'problem',
      problem: { type: 'https://easyesg.md/problems/conflict', title: 'Refuzat', detail, status: 409 },
    });
    const { onExported } = await open();
    await submit();
    expect(await screen.findByText(detail)).toBeTruthy();
    expect(mocks.save).not.toHaveBeenCalled();
    expect(onExported).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: words.title })).toBeTruthy();
  });
});
