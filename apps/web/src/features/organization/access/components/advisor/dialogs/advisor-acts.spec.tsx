import { RELATIONSHIP_STATE, type ClientAccessEntry } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { formats } from '@/i18n/formats';
import { API_OUTCOME } from '@/lib/api-outcome';
import { legalDate } from '@/lib/legal-date';
import {
  changeAdvisorGrantAction,
  revokeAdvisorAccessAction,
} from '../../../actions/actions';
import type { AccessActionResult } from '../../../actions/action-results';
import { NOTICE_REGION } from '../../../tools/access-state';
import { AccessNotice } from '../../shared/access-notice';
import { AccessProvider } from '../../shared/access-context';
import { AdvisorActs } from './advisor-acts';

/**
 * The two acts on a running grant, over its page (tasks 119.3, 119.4, 289): the change starting from the grant in force
 * and sending exactly what is chosen, the revocation's confirmation, and entities that could not be read.
 */
vi.mock('../../../actions/actions', () => ({
  changeAdvisorGrantAction: vi.fn(),
  revokeAdvisorAccessAction: vi.fn(),
}));

vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

let address = new URLSearchParams();
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useSearchParams: () => address,
}));

const at = (query: string) => {
  address = new URLSearchParams(query);
  window.history.replaceState(null, '', `/organization/users/advisors/relationship-1?${query}`);
};

const OK: AccessActionResult = { status: API_OUTCOME.Ok, value: null, messages: [] };

beforeEach(() => {
  for (const action of [
    changeAdvisorGrantAction,
    revokeAdvisorAccessAction,
  ]) {
    vi.mocked(action).mockReset();
  }
});

const ENTITIES = [
  { id: 'entity-north', name: 'Brutăria Nord' },
  { id: 'entity-south', name: 'Brutăria Sud' },
];

const entry = (overrides: Partial<ClientAccessEntry>): ClientAccessEntry => ({
  id: 'relationship-1',
  firmOrganizationId: 'firm-1',
  clientOrganizationId: 'client-1',
  clientName: 'Brutăria',
  state: RELATIONSHIP_STATE.ACTIVE,
  entityScope: [],
  expiresOn: null,
  declineReason: null,
  requestedAt: Date.UTC(2026, 10, 2),
  stateChangedAt: Date.UTC(2026, 10, 2),
  firmName: 'Contabil Plus',
  requester: { displayName: 'Mara Ciobanu', email: 'mara@contabil.md' },
  enterers: [],
  entities: [],
  ...overrides,
});

const open = (granted: ClientAccessEntry, entities: typeof ENTITIES | null = ENTITIES) =>
  render(
    <NextIntlClientProvider
      locale="ro"
      formats={formats}
      timeZone="Europe/Chisinau"
      messages={{ organization: ro.organization, identity: ro.identity, forms: ro.forms, chrome: ro.chrome }}
    >
      <AccessProvider>
        <AccessNotice region={NOTICE_REGION.ADVISOR} />
        <AdvisorActs entry={granted} entities={entities} />
      </AccessProvider>
    </NextIntlClientProvider>,
  );

const words = ro.organization.access.advisor;
const firmWords = (text: string) => text.replace('{firm}', 'Contabil Plus');

describe('AdvisorActs — the change (task 119.4)', () => {
  it('starts from the grant in force and saves exactly what is chosen', async () => {
    vi.mocked(changeAdvisorGrantAction).mockResolvedValue(OK);
    at('panel=change');
    open(entry({ entityScope: ['entity-north'], expiresOn: { date: '2027-03-31', timezone: 'Europe/Chisinau' } }));

    expect(screen.getByRole('checkbox', { name: 'Brutăria Nord' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Brutăria Sud' })).not.toBeChecked();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Brutăria Nord' }));
    await userEvent.click(screen.getByRole('button', { name: words.change.submit }));

    expect(changeAdvisorGrantAction).toHaveBeenCalledWith({
      relationshipId: 'relationship-1',
      grant: { entityIds: [], expiresOn: legalDate('2027-03-31') },
    });
    expect(await screen.findByText(firmWords(words.done.changed))).toBeInTheDocument();
  });

  it('offers no change where the entities could not be read, and says so', () => {
    at('panel=change');
    open(entry({}), null);

    expect(screen.getByText(words.grant.entitiesUnavailable)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: words.change.submit })).toBeNull();
  });
});

describe('AdvisorActs — the revocation (task 119.3)', () => {
  it('names the firm and what follows, and revokes on confirmation', async () => {
    vi.mocked(revokeAdvisorAccessAction).mockResolvedValue(OK);
    at('panel=revoke');
    open(entry({}));

    expect(screen.getByText(words.revoke.consequence)).toBeInTheDocument();
    expect(screen.getByText(words.revoke.retained)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: words.revoke.confirm }));

    expect(revokeAdvisorAccessAction).toHaveBeenCalledWith({ relationshipId: 'relationship-1' });
    expect(await screen.findByText(firmWords(words.done.revoked))).toBeInTheDocument();
  });

  it('keeps the page and says so where the browser has no connection (task 311)', async () => {
    vi.mocked(revokeAdvisorAccessAction).mockRejectedValue(new TypeError('Failed to fetch'));
    at('panel=revoke');
    open(entry({}));

    await userEvent.click(screen.getByRole('button', { name: words.revoke.confirm }));

    expect(await screen.findByText(ro.identity.unreachable.title)).toBeInTheDocument();
  });
});
