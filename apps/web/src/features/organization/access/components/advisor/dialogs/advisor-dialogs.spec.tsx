import { RELATIONSHIP_STATE, type ClientAccessEntry } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { formats } from '@/i18n/formats';
import { API_OUTCOME } from '@/lib/api-outcome';
import {
  declineAdvisorRequestAction,
  generateAccessCodeAction,
  grantAdvisorAccessAction,
} from '../../../actions/actions';
import type { AccessActionResult } from '../../../actions/action-results';
import { NOTICE_REGION } from '../../../tools/access-state';
import { AccessNotice } from '../../shared/access-notice';
import { AccessProvider } from '../../shared/access-context';
import { AdvisorDialogs } from './advisor-dialogs';

/**
 * The dialogues over *Advisors* (task 119): the review's empty picker and what each answer sends, the code shown once —
 * and the arms a browser cannot reach without contriving them: a request that moved on since the page was read, and
 * entities that could not be read. The grant's own acts are `advisor-acts.spec.tsx`'s, over its page.
 */
vi.mock('../../../actions/actions', () => ({
  grantAdvisorAccessAction: vi.fn(),
  declineAdvisorRequestAction: vi.fn(),
  generateAccessCodeAction: vi.fn(),
}));

vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

let address = new URLSearchParams();
vi.mock('next/navigation', () => ({ useSearchParams: () => address }));

const at = (query: string) => {
  address = new URLSearchParams(query);
  window.history.replaceState(null, '', `/organization/users/advisors?${query}`);
};

const OK: AccessActionResult = { status: API_OUTCOME.Ok, value: null, messages: [] };

beforeEach(() => {
  for (const action of [
    grantAdvisorAccessAction,
    declineAdvisorRequestAction,
        generateAccessCodeAction,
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
  state: RELATIONSHIP_STATE.PENDING,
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

const open = (entries: readonly ClientAccessEntry[], entities: typeof ENTITIES | null = ENTITIES) =>
  render(
    <NextIntlClientProvider
      locale="ro"
      formats={formats}
      timeZone="Europe/Chisinau"
      messages={{ organization: ro.organization, identity: ro.identity, forms: ro.forms, chrome: ro.chrome }}
    >
      <AccessProvider>
        <AccessNotice region={NOTICE_REGION.ADVISOR} />
        <AdvisorDialogs entries={entries} entities={entities} />
      </AccessProvider>
    </NextIntlClientProvider>,
  );

const words = ro.organization.access.advisor;
const firmWords = (text: string) => text.replace('{firm}', 'Contabil Plus');

describe('AdvisorDialogs — the review (task 119.1)', () => {
  it('starts with no entity ticked, says a grant of none plainly, and grants exactly what is ticked', async () => {
    vi.mocked(grantAdvisorAccessAction).mockResolvedValue(OK);
    at('panel=review&relationship=relationship-1');
    open([entry({})]);

    expect(screen.getByRole('dialog', { name: firmWords(words.review.heading) })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Brutăria Nord' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Brutăria Sud' })).not.toBeChecked();
    expect(screen.getByText(words.grant.opensNothing)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Brutăria Sud' }));
    expect(screen.getByText(words.grant.opens.replace('{names}', 'Brutăria Sud'))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: words.review.submit }));

    expect(grantAdvisorAccessAction).toHaveBeenCalledWith({
      relationshipId: 'relationship-1',
      grant: { entityIds: ['entity-south'], expiresOn: null },
    });
    expect(await screen.findByText(firmWords(words.done.granted))).toBeInTheDocument();
    expect(declineAdvisorRequestAction).not.toHaveBeenCalled();
  });

  it('declines with the reason as typed, trimmed, and with none when the field is left empty', async () => {
    vi.mocked(declineAdvisorRequestAction).mockResolvedValue(OK);
    at('panel=review&relationship=relationship-1');
    const { unmount } = open([entry({})]);

    await userEvent.type(screen.getByRole('textbox', { name: words.review.reason }), '  Lucrăm cu altă firmă. ');
    await userEvent.click(screen.getByRole('button', { name: words.review.decline }));
    expect(declineAdvisorRequestAction).toHaveBeenCalledWith({
      relationshipId: 'relationship-1',
      reason: 'Lucrăm cu altă firmă.',
    });
    expect(await screen.findByText(firmWords(words.done.declined))).toBeInTheDocument();
    unmount();

    at('panel=review&relationship=relationship-1');
    open([entry({})]);
    await userEvent.click(screen.getByRole('button', { name: words.review.decline }));
    expect(declineAdvisorRequestAction).toHaveBeenLastCalledWith({ relationshipId: 'relationship-1', reason: null });
    expect(grantAdvisorAccessAction).not.toHaveBeenCalled();
  });

  it('offers no grant where the entities could not be read, and still offers the decline', () => {
    at('panel=review&relationship=relationship-1');
    open([entry({})], null);

    expect(screen.getByText(words.grant.entitiesUnavailable)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: words.review.submit })).toBeNull();
    expect(screen.getByRole('button', { name: words.review.decline })).toBeInTheDocument();
  });

  it('says a request answered since the page was read has moved on, rather than offering an answer', () => {
    at('panel=review&relationship=relationship-1');
    open([entry({ state: RELATIONSHIP_STATE.ACTIVE })]);

    expect(screen.getByText(words.review.gone)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: words.review.submit })).toBeNull();
  });
});

describe('AdvisorDialogs — the access code (task 119.5)', () => {
  it('generates nothing until asked, then shows the code once with when it stops working', async () => {
    vi.mocked(generateAccessCodeAction).mockResolvedValue({
      status: API_OUTCOME.Ok,
      value: { code: 'K7MD-2QXP-9F3A', expiresAt: Date.UTC(2026, 11, 11, 10) },
      messages: [],
    });
    at('panel=code');
    open([]);

    expect(generateAccessCodeAction).not.toHaveBeenCalled();
    expect(screen.getByText(words.code.replaces)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: words.code.generate }));

    expect(generateAccessCodeAction).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('K7MD-2QXP-9F3A')).toBeInTheDocument();
    expect(screen.getByText(words.code.shownOnce)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: words.code.generate })).toBeNull();
  });
});

describe('AdvisorDialogs — their keys', () => {
  // Each dialogue is keyed on its own opening, so a form starts afresh each time it opens. Keyed on the opening alone,
  // the review and the code — siblings — both read `closed` whenever a request waits and neither is open, and React
  // logged the collision on every such page. One case only: React warns about a key once per process, so a second case
  // here could not fail.
  it('gives each dialogue a key of its own while none is open', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    at('');
    open([entry({})]);

    const collisions = logged.mock.calls.filter((call) => String(call[0]).includes('two children with the same key'));
    logged.mockRestore();
    expect(collisions).toEqual([]);
  });
});
