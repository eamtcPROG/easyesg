import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import type { DataSubjectRequestRecord } from '@easyesg/contracts';
import { MAIN_CONTENT_ID } from '@easyesg/ui';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { DATA_REQUEST_SUBJECT, type DataRequestSubject } from '../../tools/data-request-fields';
import { DataRequestDialog } from './data-request-dialog';

/**
 * The form over a mocked wire (task 196; `architecture.md` §12.5.6's task-196 row (3), (4)). Under test is what the api
 * cannot see: what each kind asks and under which words, a category leaving one set for the other, what is refused at
 * the field, what is sent, a refusal keeping the form open, and focus once the control that opened it is gone.
 */
const mocks = vi.hoisted(() => ({ record: vi.fn() }));

vi.mock('../../queries/data-subject-requests', () => ({
  DATA_SUBJECT_REQUESTS_QUERY_KEY: ['admin', 'data-subject-requests'],
  recordDataSubjectRequest: mocks.record,
}));

const ZONE = 'Europe/Chisinau';
const RECORD: DataSubjectRequestRecord = {
  id: '6f0d7d4e-5f1c-4a55-9a51-3f5c1c2b0a01',
  reference: 'SR-000042',
  kind: 'access',
  receivedOn: { date: '2026-11-02', timezone: ZONE },
  dueOn: { date: '2026-12-02', timezone: ZONE },
  fulfilledOn: { date: '2026-11-20', timezone: ZONE },
  late: false,
  categories: ['profile'],
  retained: [],
  recordedAt: Date.UTC(2026, 10, 20, 9),
  corrects: null,
  replacedAt: null,
};

const words = ro.platform.dataRequests;
const TICKET: DataRequestSubject = { kind: DATA_REQUEST_SUBJECT.TICKET, reference: 'SR-000042' };

/** A list as the two that open the form are: the control that opened it goes once a record is written. */
function Opener({ subject, onRecorded }: { readonly subject: DataRequestSubject; readonly onRecorded: () => void }) {
  const [state, setState] = useState<'closed' | 'open' | 'recorded'>('closed');
  return (
    <main id={MAIN_CONTENT_ID} tabIndex={-1}>
      {state === 'recorded' ? null : (
        <button type="button" onClick={() => setState('open')}>
          opener
        </button>
      )}
      {state === 'open' ? (
        <DataRequestDialog
          subject={subject}
          onClose={() => setState('closed')}
          onRecorded={() => {
            setState('recorded');
            onRecorded();
          }}
        />
      ) : null}
    </main>
  );
}

const open = async (subject: DataRequestSubject = TICKET) => {
  const onRecorded = vi.fn();
  render(
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={new QueryClient()}>
        <Opener subject={subject} onRecorded={onRecorded} />
      </QueryClientProvider>
    </IntlProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'opener' }));
  return { onRecorded, dialog: await screen.findByRole('dialog') };
};

const choose = async (kind: keyof typeof words.kinds) => {
  await userEvent.click(screen.getByRole('combobox', { name: words.form.kind }));
  await userEvent.click(await screen.findByRole('option', { name: words.kinds[kind] }));
};

const fulfilOn = (day: string) => {
  fireEvent.change(screen.getByLabelText(words.form.fulfilledOn), { target: { value: day } });
};

const group = (legend: string) => screen.getByRole('group', { name: legend });

/** jsdom implements neither, and Radix Select calls both while opening (`adoption-form.spec.tsx`'s stubs). */
beforeAll(() => {
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.record.mockResolvedValue({ status: 'ok', value: RECORD, messages: [] });
});

describe('recording a data-subject request (task 196)', () => {
  it('states the reference, asks for the data under the kind’s words, and sends both', async () => {
    const { dialog, onRecorded } = await open();
    expect(within(dialog).getByText('SR-000042')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: words.form.reference })).toBeNull();
    expect(screen.queryByRole('group')).toBeNull();

    await choose('access');
    await userEvent.click(within(group(words.acted.access)).getByLabelText(words.categories.sessions));
    await userEvent.click(within(group(words.acted.access)).getByLabelText(words.categories.profile));
    expect(screen.queryByRole('group', { name: words.kept })).toBeNull();
    fulfilOn('2026-11-20');
    await userEvent.click(screen.getByRole('button', { name: words.form.record.submit }));

    await waitFor(() => expect(onRecorded).toHaveBeenCalledOnce());
    expect(mocks.record.mock.calls[0]?.[0]).toEqual({
      reference: 'SR-000042',
      kind: 'access',
      fulfilledOn: '2026-11-20',
      categories: ['profile', 'sessions'],
      retained: [],
      corrects: null,
    });
  });

  it('asks an erasure for both sets, each without what the other took, and admits nothing erased', async () => {
    await open();
    await choose('erasure');
    const erased = group(words.acted.erasure);
    const kept = group(words.kept);

    await userEvent.click(within(erased).getByLabelText(words.categories.profile));
    expect(within(kept).queryByLabelText(words.categories.profile)).toBeNull();
    await userEvent.click(within(kept).getByLabelText(words.categories.support_requests));
    expect(within(erased).queryByLabelText(words.categories.support_requests)).toBeNull();
    await userEvent.click(within(erased).getByLabelText(words.categories.profile));
    expect(within(kept).getByLabelText(words.categories.profile)).toBeTruthy();

    fulfilOn('2026-11-20');
    await userEvent.click(screen.getByRole('button', { name: words.form.record.submit }));
    await waitFor(() =>
      expect(mocks.record.mock.calls[0]?.[0]).toMatchObject({ categories: [], retained: ['support_requests'] }),
    );
  });

  it('takes a category out of the kept set when another kind is carried out on it', async () => {
    await open();
    await choose('erasure');
    await userEvent.click(within(group(words.kept)).getByLabelText(words.categories.profile));
    await choose('access');
    await userEvent.click(within(group(words.acted.access)).getByLabelText(words.categories.profile));
    await choose('erasure');

    expect(within(group(words.acted.erasure)).getByLabelText<HTMLInputElement>(words.categories.profile).checked).toBe(true);
    expect(within(group(words.kept)).queryByLabelText(words.categories.profile)).toBeNull();
  });

  it('refuses an empty form at the fields, then a day to come, and sends neither', async () => {
    await open();
    await userEvent.click(screen.getByRole('button', { name: words.form.record.submit }));
    expect(await screen.findByText(words.form.summaryTitle)).toBeTruthy();
    expect(screen.getAllByText(words.form.kindMissing)).toHaveLength(2);
    expect(screen.getAllByText(words.form.fulfilledOnMissing)).toHaveLength(2);

    await choose('rectification');
    fulfilOn('2999-01-01');
    await userEvent.click(screen.getByRole('button', { name: words.form.record.submit }));
    expect(await screen.findAllByText(words.form.fulfilledOnFuture)).toHaveLength(2);
    expect(screen.getAllByText(words.form.actedMissing)).toHaveLength(2);

    // Another kind asks the sets anew, so what was said of the first leaves.
    await choose('erasure');
    expect(screen.queryByText(words.form.actedMissing)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: words.form.record.submit }));
    expect(await screen.findAllByText(words.form.keptMissing)).toHaveLength(2);
    expect(mocks.record).not.toHaveBeenCalled();
  });

  it('keeps the form open with the api’s words when the record is refused', async () => {
    const detail = 'Pentru această referință există deja o înregistrare de același tip.';
    mocks.record.mockResolvedValue({
      status: 'problem',
      problem: { type: 'https://easyesg.md/problems/conflict', title: 'Conflict', detail, status: 409 },
    });
    const { onRecorded } = await open({ kind: DATA_REQUEST_SUBJECT.RECORD, record: RECORD });
    await userEvent.click(screen.getByRole('button', { name: words.form.correct.submit }));
    expect(await screen.findByText(detail)).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(onRecorded).not.toHaveBeenCalled();
  });
});

describe('correcting a record (task 196)', () => {
  it('opens on what the record says, the reference editable, and names the record it corrects', async () => {
    await open({ kind: DATA_REQUEST_SUBJECT.RECORD, record: RECORD });
    const reference = screen.getByRole('textbox', { name: words.form.reference });
    expect((reference as HTMLInputElement).value).toBe('SR-000042');
    expect(screen.getByText(/2 noiembrie 2026/u)).toBeTruthy();

    await userEvent.clear(reference);
    await userEvent.type(reference, '42');
    await userEvent.click(screen.getByRole('button', { name: words.form.correct.submit }));
    expect(await screen.findAllByText(words.form.referenceInvalid)).toHaveLength(2);

    await userEvent.clear(reference);
    await userEvent.type(reference, 'SR-000043');
    await userEvent.click(screen.getByRole('button', { name: words.form.correct.submit }));
    await waitFor(() =>
      expect(mocks.record.mock.calls[0]?.[0]).toEqual({
        reference: 'SR-000043',
        kind: 'access',
        fulfilledOn: '2026-11-20',
        categories: ['profile'],
        retained: [],
        corrects: RECORD.id,
      }),
    );
  });

  it('gives focus to the page once written, and back to its control when abandoned', async () => {
    await open({ kind: DATA_REQUEST_SUBJECT.RECORD, record: RECORD });
    await userEvent.click(screen.getByRole('button', { name: words.form.cancel }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'opener' })));

    await userEvent.click(screen.getByRole('button', { name: 'opener' }));
    await userEvent.click(screen.getByRole('button', { name: words.form.correct.submit }));
    await waitFor(() => expect(document.activeElement?.id).toBe(MAIN_CONTENT_ID));
  });
});
