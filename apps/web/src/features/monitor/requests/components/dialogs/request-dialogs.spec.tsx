import { REPORT_SCOPE, type ReportRequest } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { formats } from '@/i18n/formats';
import { API_OUTCOME } from '@/lib/api-outcome';
import type { Notice } from '@/lib/notice';
import {
  askForReportAction,
  changeReportRequestAction,
  withdrawReportRequestAction,
} from '../../actions/actions';
import type { AskableClient } from '../../tools/report-requests';
import { RequestDialogs } from './request-dialogs';

/**
 * S-46's dialogues (task 247.2): what each sends, what a change and a withdrawal say about a report already named, and
 * the arms a browser cannot reach without contriving them — a request gone since the page was read, an ask with no
 * company ticked, and a refusal said inside the dialogue it refused.
 */
vi.mock('../../actions/actions', () => ({
  askForReportAction: vi.fn(),
  changeReportRequestAction: vi.fn(),
  withdrawReportRequestAction: vi.fn(),
}));

let address = new URLSearchParams();
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useSearchParams: () => address,
}));

const at = (query: string) => {
  address = new URLSearchParams(query);
  window.history.replaceState(null, '', `/monitor/requests?${query}`);
};

beforeEach(() => {
  for (const action of [askForReportAction, changeReportRequestAction, withdrawReportRequestAction]) {
    vi.mocked(action).mockReset();
  }
});

const request = (overrides: Partial<ReportRequest> = {}): ReportRequest => ({
  id: 'request-1',
  relationshipId: 'relationship-1',
  clientOrganizationId: 'client-1',
  clientName: 'Moara Nouă',
  fiscalYear: 2026,
  scope: REPORT_SCOPE.BASIC,
  dueDate: { date: '2027-04-30', timezone: 'Europe/Chisinau' },
  requestedAt: Date.UTC(2026, 11, 1),
  namedAt: null,
  ...overrides,
});

const CLIENTS: readonly AskableClient[] = [
  { relationshipId: 'relationship-1', name: 'Moara Nouă' },
  { relationshipId: 'relationship-2', name: 'Vinăria Sud' },
];

const open = (requests: readonly ReportRequest[], onDone: (notice: Notice) => void = vi.fn()) =>
  render(
    <NextIntlClientProvider
      locale="ro"
      formats={formats}
      timeZone="Europe/Chisinau"
      messages={{ monitor: ro.monitor, identity: ro.identity, forms: ro.forms, chrome: ro.chrome }}
    >
      <RequestDialogs requests={requests} clients={CLIENTS} onDoneAction={onDone} />
    </NextIntlClientProvider>,
  );

describe('S-46 dialogues', () => {
  it('says a request gone since the page was read, rather than offering a form', () => {
    at('panel=change&request=request-9');
    open([request()]);
    expect(screen.getByRole('dialog', { name: 'Cererea nu mai este aici' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('opens a change on the request as it stands and sends the day alone', async () => {
    vi.mocked(changeReportRequestAction).mockResolvedValue({ status: API_OUTCOME.Ok, value: null, messages: [] });
    const onDone = vi.fn();
    at('panel=change&request=request-1');
    open([request()], onDone);

    const year = screen.getByRole('textbox', { name: /Anul de raportare/u });
    expect(year).toHaveValue('2026');
    await userEvent.clear(year);
    await userEvent.type(year, '2025');
    await userEvent.click(screen.getByRole('button', { name: 'Salvați modificarea' }));

    expect(changeReportRequestAction).toHaveBeenCalledExactlyOnceWith({
      requestId: 'request-1',
      terms: { fiscalYear: 2025, scope: REPORT_SCOPE.BASIC, dueDate: '2027-04-30' },
    });
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('says before a change that a named report may stop being shown', () => {
    at('panel=change&request=request-1');
    open([request({ namedAt: Date.UTC(2026, 11, 2) })]);
    expect(screen.getByText(/a ales deja un raport/u)).toBeInTheDocument();
  });

  it('refuses a year that is not four digits before anything is sent', async () => {
    at('panel=change&request=request-1');
    open([request()]);
    const year = screen.getByRole('textbox', { name: /Anul de raportare/u });
    await userEvent.clear(year);
    await userEvent.type(year, '26');
    await userEvent.click(screen.getByRole('button', { name: 'Salvați modificarea' }));
    expect(changeReportRequestAction).not.toHaveBeenCalled();
    // Said twice by design: beside the field and in the summary above the form, which links to it (UX-111).
    expect(screen.getAllByText(/Anul trebuie scris din patru cifre/u)).toHaveLength(2);
  });

  it('refuses an ask that names no company, before anything is sent', async () => {
    at('panel=ask');
    open([]);
    await userEvent.type(screen.getByRole('textbox', { name: /Anul de raportare/u }), '2026');
    await userEvent.click(screen.getByRole('button', { name: 'Trimiteți cererea' }));
    expect(askForReportAction).not.toHaveBeenCalled();
  });

  it('keeps a refused withdrawal open with the api’s words, and says the named report stops being shown', async () => {
    vi.mocked(withdrawReportRequestAction).mockResolvedValue({
      status: API_OUTCOME.Problem,
      problem: { type: 'conflict', title: 'Cererea s-a schimbat', status: 409, detail: 'Reîncărcați pagina.' },
    });
    const onDone = vi.fn();
    at('panel=withdraw&request=request-1');
    open([request({ namedAt: Date.UTC(2026, 11, 2) })], onDone);

    expect(screen.getByText(/raportul ales nu vă mai este arătat/u)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retrageți cererea' }));
    expect(withdrawReportRequestAction).toHaveBeenCalledExactlyOnceWith({ requestId: 'request-1' });
    expect(await screen.findByText('Cererea s-a schimbat')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('keeps a change open with what was typed where the browser has no connection (task 311)', async () => {
    vi.mocked(changeReportRequestAction).mockRejectedValue(new TypeError('Failed to fetch'));
    at('panel=change&request=request-1');
    open([request()]);

    const year = screen.getByRole('textbox', { name: /Anul de raportare/u });
    await userEvent.clear(year);
    await userEvent.type(year, '2025');
    await userEvent.click(screen.getByRole('button', { name: 'Salvați modificarea' }));

    expect(await screen.findByText(ro.identity.unreachable.title)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Anul de raportare/u })).toHaveValue('2025');
  });
});
