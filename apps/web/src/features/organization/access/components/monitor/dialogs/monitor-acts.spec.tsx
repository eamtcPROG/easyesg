import { RELATIONSHIP_STATE, type ClientReportRequest, type MonitoringAccessEntry } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { formats } from '@/i18n/formats';
import { API_OUTCOME } from '@/lib/api-outcome';
import {
  nameReportAction,
  revokeMonitoringAccessAction,
  unnameReportAction,
} from '../../../actions/actions';
import type { AccessActionResult } from '../../../actions/action-results';
import { NOTICE_REGION } from '../../../tools/access-state';
import { AccessNotice } from '../../shared/access-notice';
import { AccessProvider } from '../../shared/access-context';
import { MonitorActs } from './monitor-acts';

/**
 * The acts on running access, over its page (tasks 246.2, 247.2, 289): the revocation's confirmation, a report named in
 * answer to a request and no longer shared — and a request that is no longer open.
 */
vi.mock('../../../actions/actions', () => ({
  revokeMonitoringAccessAction: vi.fn(),
  nameReportAction: vi.fn(),
  unnameReportAction: vi.fn(),
}));

vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

let address = new URLSearchParams();
vi.mock('next/navigation', () => ({ useSearchParams: () => address }));

const at = (query: string) => {
  address = new URLSearchParams(query);
  window.history.replaceState(null, '', `/organization/users/monitoring/relationship-1?${query}`);
};

const OK: AccessActionResult = { status: API_OUTCOME.Ok, value: null, messages: [] };

beforeEach(() => {
  for (const action of [
    revokeMonitoringAccessAction,
    nameReportAction,
    unnameReportAction,
  ]) {
    vi.mocked(action).mockReset();
  }
});

const entry = (overrides: Partial<MonitoringAccessEntry>): MonitoringAccessEntry => ({
  id: 'relationship-1',
  monitorOrganizationId: 'monitor-1',
  state: RELATIONSHIP_STATE.ACTIVE,
  expiresOn: null,
  declineReason: null,
  requestedAt: Date.UTC(2026, 10, 2),
  stateChangedAt: Date.UTC(2026, 10, 2),
  monitorName: 'Banca Verde',
  requester: { displayName: 'Ion Rusu', email: 'ion@banca.md' },
  openers: [],
  requests: [],
  ...overrides,
});

const open = (granted: MonitoringAccessEntry) =>
  render(
    <NextIntlClientProvider
      locale="ro"
      formats={formats}
      timeZone="Europe/Chisinau"
      messages={{ organization: ro.organization, identity: ro.identity, forms: ro.forms, chrome: ro.chrome }}
    >
      <AccessProvider>
        <AccessNotice region={NOTICE_REGION.MONITOR} />
        <MonitorActs entry={granted} />
      </AccessProvider>
    </NextIntlClientProvider>,
  );

const words = ro.organization.access.monitor;
const named = (text: string) => text.replace('{monitor}', 'Banca Verde');

describe('MonitorActs — the revocation (task 246.2; UC-223)', () => {
  it('names the organization and what follows, and revokes on confirmation', async () => {
    vi.mocked(revokeMonitoringAccessAction).mockResolvedValue(OK);
    at('panel=monitor-revoke');
    open(entry({}));

    expect(screen.getByText(words.revoke.consequence)).toBeInTheDocument();
    expect(screen.getByText(words.revoke.retained)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: words.revoke.confirm }));

    expect(revokeMonitoringAccessAction).toHaveBeenCalledWith({ relationshipId: 'relationship-1' });
    expect(await screen.findByText(named(words.done.revoked))).toBeInTheDocument();
  });
});

describe('MonitorActs — the report named in answer (task 247.2; UC-227)', () => {
  const report = { reportId: 'report-2026', entityName: 'Livada de Aur', fiscalYear: 2026, scope: 'basic' } as const;
  const asked = (overrides: Partial<ClientReportRequest>): ClientReportRequest => ({
    id: 'request-1',
    fiscalYear: 2026,
    scope: 'basic',
    dueDate: { date: '2027-04-30', timezone: 'Europe/Chisinau' },
    requestedAt: Date.UTC(2026, 11, 1),
    namedReportId: null,
    namedAt: null,
    namedReport: null,
    answering: [report],
    ...overrides,
  });
  const withRequest = (request: ClientReportRequest) => entry({ requests: [request] });

  it('says what naming means, and names again the report already named when confirmed', async () => {
    vi.mocked(nameReportAction).mockResolvedValue(OK);
    at('panel=monitor-name&request=request-1');
    open(withRequest(asked({ namedReportId: report.reportId, namedAt: 1, namedReport: report })));

    expect(screen.getByRole('dialog', { name: named(words.nameDialog.heading) })).toBeInTheDocument();
    expect(screen.getByText(named(words.nameDialog.visible))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: words.nameDialog.submit }));

    expect(nameReportAction).toHaveBeenCalledWith({ requestId: 'request-1', reportId: 'report-2026' });
    expect(await screen.findByText(named(words.done.named))).toBeInTheDocument();
  });

  it('refuses to send with no report chosen, saying why', async () => {
    at('panel=monitor-name&request=request-1');
    open(withRequest(asked({})));

    await userEvent.click(screen.getByRole('button', { name: words.nameDialog.submit }));

    // Said twice on purpose (UX-111): the summary's link to the field, and beneath the field itself.
    expect(await screen.findByRole('link', { name: words.nameDialog.required })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: words.nameDialog.report })).toHaveAccessibleDescription(
      expect.stringContaining(words.nameDialog.required),
    );
    expect(nameReportAction).not.toHaveBeenCalled();
  });

  it('says how to make a report where none answers, and offers nothing to send', () => {
    at('panel=monitor-name&request=request-1');
    open(withRequest(asked({ answering: [] })));

    expect(screen.getByText(words.nameDialog.noneAnswering.replace('{year}', '2026'))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: words.nameDialog.submit })).toBeNull();
  });

  it('ends the sharing on confirmation, the request staying open', async () => {
    vi.mocked(unnameReportAction).mockResolvedValue(OK);
    at('panel=monitor-unname&request=request-1');
    open(withRequest(asked({ namedReportId: report.reportId, namedAt: 1, namedReport: report })));

    expect(screen.getByText(words.unname.retained)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: words.unname.confirm }));

    expect(unnameReportAction).toHaveBeenCalledWith({ requestId: 'request-1' });
    expect(await screen.findByText(named(words.done.unnamed))).toBeInTheDocument();
  });

  it('says a request no longer open has moved on, rather than offering a naming', () => {
    at('panel=monitor-name&request=request-gone');
    open(withRequest(asked({})));

    expect(screen.getByText(words.nameDialog.gone)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: words.nameDialog.submit })).toBeNull();
  });
});
