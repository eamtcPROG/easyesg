import { RELATIONSHIP_STATE, type MonitoringAccessEntry } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { formats } from '@/i18n/formats';
import { API_OUTCOME } from '@/lib/api-outcome';
import { legalDate } from '@/lib/legal-date';
import {
  declineMonitoringRequestAction,
  grantMonitoringAccessAction,
} from '../../../actions/actions';
import type { AccessActionResult } from '../../../actions/action-results';
import { NOTICE_REGION } from '../../../tools/access-state';
import { AccessNotice } from '../../shared/access-notice';
import { AccessProvider } from '../../shared/access-context';
import { MonitorDialogs } from './monitor-dialogs';

/**
 * The dialogue over *Monitoring* (task 246.2): what a grant means said before it is given and what each answer sends —
 * and the arms a browser cannot reach without contriving them: a request that moved on since the page was read, and a
 * refusal said above the form it refused. The access's own acts are `monitor-acts.spec.tsx`'s, over its page.
 */
vi.mock('../../../actions/actions', () => ({
  grantMonitoringAccessAction: vi.fn(),
  declineMonitoringRequestAction: vi.fn(),
}));

vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

let address = new URLSearchParams();
vi.mock('next/navigation', () => ({ useSearchParams: () => address }));

const at = (query: string) => {
  address = new URLSearchParams(query);
  window.history.replaceState(null, '', `/organization/users/monitoring?${query}`);
};

const OK: AccessActionResult = { status: API_OUTCOME.Ok, value: null, messages: [] };

beforeEach(() => {
  for (const action of [
    grantMonitoringAccessAction,
    declineMonitoringRequestAction,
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

const open = (entries: readonly MonitoringAccessEntry[]) =>
  render(
    <NextIntlClientProvider
      locale="ro"
      formats={formats}
      timeZone="Europe/Chisinau"
      messages={{ organization: ro.organization, identity: ro.identity, forms: ro.forms, chrome: ro.chrome }}
    >
      <AccessProvider>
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
