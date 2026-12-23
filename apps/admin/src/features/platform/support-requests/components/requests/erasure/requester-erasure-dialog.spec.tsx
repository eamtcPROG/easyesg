import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { IntlProvider } from 'use-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequesterErasurePreview } from '@easyesg/contracts';
import { MAIN_CONTENT_ID } from '@easyesg/ui';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { RequesterErasureDialog } from './requester-erasure-dialog';

/**
 * The erasure over a mocked wire (task 197; `architecture.md` §12.5.6's task-197 row). Under test is what the api cannot
 * see: that nothing is offered while something is in the way, that a request sent signed out waits for the operator's
 * word, that nothing is sent before the consequence is confirmed, and what a refusal leaves on screen.
 */
const mocks = vi.hoisted(() => ({ read: vi.fn(), erase: vi.fn() }));

vi.mock('../../../queries/data-subject-requests', () => ({
  DATA_SUBJECT_REQUESTS_QUERY_KEY: ['admin', 'data-subject-requests'],
  requesterErasureQuery: (reference: string) => ({
    queryKey: ['admin', 'requester-erasure', reference],
    queryFn: () => mocks.read(reference) as unknown,
    gcTime: 0,
  }),
  eraseRequester: mocks.erase,
}));

const words = ro.platform.dataRequests.erasure;
const { categories, unconfirmed } = ro.platform.dataRequests;

const PREVIEW: RequesterErasurePreview = {
  reference: 'SR-000042',
  sentSignedIn: true,
  hasAccount: true,
  erases: ['profile', 'memberships'],
  keeps: ['support_requests', 'change_history'],
  heldBackBy: [],
  leavesEmpty: [],
  recorded: false,
};

const answer = (preview: Partial<RequesterErasurePreview> = {}) => ({
  status: 'ok',
  value: { ...PREVIEW, ...preview },
  messages: [],
});

/** The list as it is: the row that opened the erasure is left behind once it is done. */
function Opener({ onErased }: { readonly onErased: () => void }) {
  const [state, setState] = useState<'closed' | 'open' | 'erased'>('closed');
  return (
    <main id={MAIN_CONTENT_ID} tabIndex={-1}>
      {state === 'erased' ? null : (
        <button type="button" onClick={() => setState('open')}>
          opener
        </button>
      )}
      {state === 'open' ? (
        <RequesterErasureDialog
          reference="SR-000042"
          onClose={() => setState('closed')}
          onErased={() => {
            setState('erased');
            onErased();
          }}
        />
      ) : null}
    </main>
  );
}

const open = async () => {
  const onErased = vi.fn();
  render(
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Opener onErased={onErased} />
      </QueryClientProvider>
    </IntlProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'opener' }));
  return { onErased, dialog: await screen.findByRole('dialog', { name: words.title }) };
};

const submit = () => screen.queryByRole('button', { name: words.submit });
const confirmation = () => screen.findByRole('alertdialog', { name: words.confirm.title });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.read.mockResolvedValue(answer());
  mocks.erase.mockResolvedValue({ status: 'ok', value: {}, messages: [] });
});

describe('erasing a requester’s account data (task 197)', () => {
  it('shows what goes and what stays, asks once more, and sends the reference alone', async () => {
    const { dialog, onErased } = await open();
    expect(mocks.read).toHaveBeenCalledWith('SR-000042');
    await waitFor(() => expect(submit()).toBeTruthy());
    expect(within(dialog).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      categories.profile,
      categories.memberships,
      categories.support_requests,
      categories.change_history,
    ]);
    expect(screen.queryByRole('checkbox')).toBeNull();

    await userEvent.click(submit()!);
    const asked = await confirmation();
    expect(within(asked).getByText('Cererea SR-000042')).toBeTruthy();
    expect(within(asked).getByText(/Profilul contului și Organizațiile și rolurile/u)).toBeTruthy();
    expect(mocks.erase).not.toHaveBeenCalled();

    await userEvent.click(within(asked).getByRole('button', { name: words.confirm.submit }));
    await waitFor(() => expect(onErased).toHaveBeenCalledOnce());
    expect(mocks.erase.mock.calls.map(([body]) => body as unknown)).toEqual([{ reference: 'SR-000042' }]);
    await waitFor(() => expect(document.activeElement?.id).toBe(MAIN_CONTENT_ID));
  });

  it('sends nothing when the confirmation is declined, and stays on the plan', async () => {
    await open();
    await waitFor(() => expect(submit()).toBeTruthy());
    await userEvent.click(submit()!);
    await userEvent.click(within(await confirmation()).getByRole('button', { name: words.cancel }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(submit()).toBeTruthy();
    expect(mocks.erase).not.toHaveBeenCalled();
  });

  it('waits for the operator’s word where the request was sent signed out', async () => {
    mocks.read.mockResolvedValue(answer({ sentSignedIn: false }));
    await open();
    expect(await screen.findByText(unconfirmed.title)).toBeTruthy();
    await userEvent.click(submit()!);
    expect(await screen.findByText(words.unconfirmed.missing)).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();

    await userEvent.click(screen.getByRole('checkbox', { name: unconfirmed.confirm }));
    await userEvent.click(submit()!);
    expect(await confirmation()).toBeTruthy();
  });

  it('offers nothing while an organization holds it back, and names the organization beside the plan', async () => {
    mocks.read.mockResolvedValue(answer({ heldBackBy: ['Lactis SRL', 'Panilino SRL'] }));
    const { dialog } = await open();
    expect(await screen.findByText(words.heldBack.title)).toBeTruthy();
    expect(within(dialog).getByText(/Lactis SRL și Panilino SRL/u)).toBeTruthy();
    expect(within(dialog).getByText(categories.profile)).toBeTruthy();
    expect(submit()).toBeNull();
    // The way out is the footer's one button then, named apart from the dialogue's × (task 298).
    expect(within(dialog).getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual([
      ro.chrome.dialog.close,
      words.close,
    ]);
    expect(words.close).not.toBe(ro.chrome.dialog.close);
  });

  it('offers nothing once the request has an erasure on record', async () => {
    mocks.read.mockResolvedValue(answer({ recorded: true, erases: [] }));
    await open();
    expect(await screen.findByText(words.recorded.title)).toBeTruthy();
    expect(submit()).toBeNull();
  });

  it('says what a list does not: no account at the address, an organization left with nobody, nothing to erase', async () => {
    mocks.read.mockResolvedValue(answer({ hasAccount: false, erases: [], leavesEmpty: ['Lactis SRL'] }));
    const { dialog } = await open();
    expect(await screen.findByText(words.addressOnly)).toBeTruthy();
    expect(within(dialog).getByText(/în Lactis SRL nu mai rămâne nimeni/u)).toBeTruthy();
    expect(within(dialog).getByText(ro.platform.dataRequests.nothing)).toBeTruthy();

    await userEvent.click(submit()!);
    const asked = await confirmation();
    expect(within(asked).getByText(words.confirm.consequenceNothing)).toBeTruthy();
    expect(within(asked).queryByText(words.confirm.retained)).toBeNull();
  });

  it('says a refusal in the api’s words and reads the plan again', async () => {
    const detail = 'Persoana este singurul administrator al unei organizații cu alți membri.';
    mocks.erase.mockResolvedValue({
      status: 'problem',
      problem: { type: 'https://easyesg.md/problems/last-administrator', title: 'Refuzat', detail, status: 409 },
    });
    const { onErased } = await open();
    await waitFor(() => expect(submit()).toBeTruthy());
    mocks.read.mockResolvedValue(answer({ heldBackBy: ['Lactis SRL'] }));
    await userEvent.click(submit()!);
    await userEvent.click(within(await confirmation()).getByRole('button', { name: words.confirm.submit }));

    expect(await screen.findByText(detail)).toBeTruthy();
    expect(await screen.findByText(words.heldBack.title)).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(submit()).toBeNull();
    expect(onErased).not.toHaveBeenCalled();
  });

  it('says the plan could not be read, and reads it again', async () => {
    mocks.read.mockResolvedValueOnce({ status: 'unreachable' });
    await open();
    expect(await screen.findByText(words.unavailable.title)).toBeTruthy();
    expect(submit()).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: words.unavailable.action }));
    await waitFor(() => expect(submit()).toBeTruthy());
  });
});
