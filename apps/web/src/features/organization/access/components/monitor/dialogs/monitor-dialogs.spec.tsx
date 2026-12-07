import { DEFAULT_PAGE_SIZE } from '@easyesg/ui';
import { RELATIONSHIP_STATE, type ClientReportRequest, type MonitoringAccessEntry } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { formats } from '@/i18n/formats';
import { API_OUTCOME } from '@/lib/api-outcome';
import { legalDate } from '@/lib/legal-date';
import { usageRegion } from '@/lib/usage-region';
import {
  declineMonitoringRequestAction,
  grantMonitoringAccessAction,
  nameReportAction,
  revokeMonitoringAccessAction,
  unnameReportAction,
} from '../../../actions/actions';
import type { AccessActionResult } from '../../../actions/action-results';
import { DEFAULT_ACCESS_VIEW, type AccessPage } from '../../../tools/access';
import { NOTICE_REGION } from '../../../tools/access-state';
import { FIRM_ARM } from '../../../tools/firm-staff';
import { AccessNotice } from '../../shared/access-notice';
import { AccessProvider } from '../../shared/access-context';
import { MonitorDialogs } from './monitor-dialogs';

/**
 * *Monitoring access*'s dialogues (task 246.2): what a grant means said before it is given and what each answer sends,
 * the revocation's confirmation — and the arms a browser cannot reach without contriving them: an entry that moved on
 * since the page was read, and a refusal said above the form it refused.
 */
vi.mock('../../../actions/actions', () => ({
  grantMonitoringAccessAction: vi.fn(),
  declineMonitoringRequestAction: vi.fn(),
  revokeMonitoringAccessAction: vi.fn(),
  nameReportAction: vi.fn(),
  unnameReportAction: vi.fn(),
}));

vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

let address = new URLSearchParams();
vi.mock('next/navigation', () => ({ useSearchParams: () => address }));

const at = (query: string) => {
  address = new URLSearchParams(query);
  window.history.replaceState(null, '', `/organization/users?${query}`);
};

const OK: AccessActionResult = { status: API_OUTCOME.Ok, value: null, messages: [] };

beforeEach(() => {
  for (const action of [
    grantMonitoringAccessAction,
    declineMonitoringRequestAction,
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
  state: RELATIONSHIP_STATE.PENDING,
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

const page: AccessPage = { rows: [], matched: 0, total: 0, page: 1, pageSize: DEFAULT_PAGE_SIZE, administrators: 1 };

const open = (entries: readonly MonitoringAccessEntry[]) =>
  render(
    <NextIntlClientProvider
      locale="ro"
      formats={formats}
      timeZone="Europe/Chisinau"
      messages={{ organization: ro.organization, identity: ro.identity, forms: ro.forms, chrome: ro.chrome }}
    >
      <AccessProvider
        page={page}
        view={DEFAULT_ACCESS_VIEW}
        seats={usageRegion({ allowance: 10, used: 1 })}
        firm={{ arm: FIRM_ARM.NOT_FIRM }}
        selfAccountId="account-ana"
      >
        <AccessNotice region={NOTICE_REGION.MONITOR} />
        <MonitorDialogs entries={entries} />
      </AccessProvider>
    </NextIntlClientProvider>,
  );

const words = ro.organization.access.monitor;
const named = (text: string) => text.replace('{monitor}', 'Banca Verde');

describe('MonitorDialogs — the review (task 246.2; UC-221, UC-222)', () => {
  it('says what a grant means before it is given, and grants read-only with no end when no last day is set', async () => {
    vi.mocked(grantMonitoringAccessAction).mockResolvedValue(OK);
    at('panel=monitor-review&relationship=relationship-1');
    open([entry({})]);

    expect(screen.getByRole('dialog', { name: named(words.review.heading) })).toBeInTheDocument();
    expect(screen.getByText(words.review.readOnly)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: words.review.submit }));

    expect(grantMonitoringAccessAction).toHaveBeenCalledWith({
      relationshipId: 'relationship-1',
      grant: { expiresOn: null },
    });
    expect(await screen.findByText(named(words.done.granted))).toBeInTheDocument();
    expect(declineMonitoringRequestAction).not.toHaveBeenCalled();
  });

  it('grants until the last day given, as a day in the reporter’s zone', async () => {
    vi.mocked(grantMonitoringAccessAction).mockResolvedValue(OK);
    at('panel=monitor-review&relationship=relationship-1');
    open([entry({})]);

    await userEvent.type(screen.getByLabelText(words.review.lastDay), '2027-03-31');
    await userEvent.click(screen.getByRole('button', { name: words.review.submit }));

    expect(grantMonitoringAccessAction).toHaveBeenCalledWith({
      relationshipId: 'relationship-1',
      grant: { expiresOn: legalDate('2027-03-31') },
    });
  });

  it('declines with the reason as typed, trimmed, and with none when the field is left empty', async () => {
    vi.mocked(declineMonitoringRequestAction).mockResolvedValue(OK);
    at('panel=monitor-review&relationship=relationship-1');
    const { unmount } = open([entry({})]);

    await userEvent.type(screen.getByRole('textbox', { name: words.review.reason }), '  Nu avem credit la această bancă. ');
    await userEvent.click(screen.getByRole('button', { name: words.review.decline }));
    expect(declineMonitoringRequestAction).toHaveBeenCalledWith({
      relationshipId: 'relationship-1',
      reason: 'Nu avem credit la această bancă.',
    });
    expect(await screen.findByText(named(words.done.declined))).toBeInTheDocument();
    unmount();

    at('panel=monitor-review&relationship=relationship-1');
    open([entry({})]);
    await userEvent.click(screen.getByRole('button', { name: words.review.decline }));
    expect(declineMonitoringRequestAction).toHaveBeenLastCalledWith({ relationshipId: 'relationship-1', reason: null });
    expect(grantMonitoringAccessAction).not.toHaveBeenCalled();
  });

  it('says the api’s refusal above the form it refused, and keeps the dialogue open', async () => {
    vi.mocked(grantMonitoringAccessAction).mockResolvedValue({
      status: API_OUTCOME.Problem,
      problem: { type: 'about:blank', title: 'Cererea nu mai așteaptă un răspuns.', status: 409 },
    });
    at('panel=monitor-review&relationship=relationship-1');
    open([entry({})]);

    await userEvent.click(screen.getByRole('button', { name: words.review.submit }));

    const dialog = screen.getByRole('dialog', { name: named(words.review.heading) });
    expect(await screen.findByText('Cererea nu mai așteaptă un răspuns.')).toBeInTheDocument();
    expect(dialog).toContainElement(screen.getByText('Cererea nu mai așteaptă un răspuns.'));
  });

  it('says a request answered since the page was read has moved on, rather than offering an answer', () => {
    at('panel=monitor-review&relationship=relationship-1');
    open([entry({ state: RELATIONSHIP_STATE.ACTIVE })]);

    expect(screen.getByText(words.review.gone)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: words.review.submit })).toBeNull();
  });
});

describe('MonitorDialogs — the revocation (task 246.2; UC-223)', () => {
  it('names the organization and what follows, and revokes on confirmation', async () => {
    vi.mocked(revokeMonitoringAccessAction).mockResolvedValue(OK);
    at('panel=monitor-revoke&relationship=relationship-1');
    open([entry({ state: RELATIONSHIP_STATE.ACTIVE })]);

    expect(screen.getByText(words.revoke.consequence)).toBeInTheDocument();
    expect(screen.getByText(words.revoke.retained)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: words.revoke.confirm }));

    expect(revokeMonitoringAccessAction).toHaveBeenCalledWith({ relationshipId: 'relationship-1' });
    expect(await screen.findByText(named(words.done.revoked))).toBeInTheDocument();
  });

  it('offers nothing to revoke where the access is no longer active', () => {
    at('panel=monitor-revoke&relationship=relationship-1');
    open([entry({ state: RELATIONSHIP_STATE.PENDING })]);

    expect(screen.getByText(words.revoke.gone)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: words.revoke.confirm })).toBeNull();
  });
});

describe('MonitorDialogs — the report named in answer (task 247.2; UC-227)', () => {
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
  const granted = (request: ClientReportRequest) => entry({ state: RELATIONSHIP_STATE.ACTIVE, requests: [request] });

  it('says what naming means, and names again the report already named when confirmed', async () => {
    vi.mocked(nameReportAction).mockResolvedValue(OK);
    at('panel=monitor-name&request=request-1');
    open([granted(asked({ namedReportId: report.reportId, namedAt: 1, namedReport: report }))]);

    expect(screen.getByRole('dialog', { name: named(words.nameDialog.heading) })).toBeInTheDocument();
    expect(screen.getByText(named(words.nameDialog.visible))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: words.nameDialog.submit }));

    expect(nameReportAction).toHaveBeenCalledWith({ requestId: 'request-1', reportId: 'report-2026' });
    expect(await screen.findByText(named(words.done.named))).toBeInTheDocument();
  });

  it('refuses to send with no report chosen, saying why', async () => {
    at('panel=monitor-name&request=request-1');
    open([granted(asked({}))]);

    await userEvent.click(screen.getByRole('button', { name: words.nameDialog.submit }));

    expect((await screen.findAllByText(words.nameDialog.required)).length).toBeGreaterThan(0);
    expect(nameReportAction).not.toHaveBeenCalled();
  });

  it('says how to make a report where none answers, and offers nothing to send', () => {
    at('panel=monitor-name&request=request-1');
    open([granted(asked({ answering: [] }))]);

    expect(screen.getByText(words.nameDialog.noneAnswering.replace('{year}', '2026'))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: words.nameDialog.submit })).toBeNull();
  });

  it('ends the sharing on confirmation, the request staying open', async () => {
    vi.mocked(unnameReportAction).mockResolvedValue(OK);
    at('panel=monitor-unname&request=request-1');
    open([granted(asked({ namedReportId: report.reportId, namedAt: 1, namedReport: report }))]);

    expect(screen.getByText(words.unname.retained)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: words.unname.confirm }));

    expect(unnameReportAction).toHaveBeenCalledWith({ requestId: 'request-1' });
    expect(await screen.findByText(named(words.done.unnamed))).toBeInTheDocument();
  });

  it('says a request no longer open has moved on, rather than offering a naming', () => {
    at('panel=monitor-name&request=request-gone');
    open([granted(asked({}))]);

    expect(screen.getByText(words.nameDialog.gone)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: words.nameDialog.submit })).toBeNull();
  });
});
