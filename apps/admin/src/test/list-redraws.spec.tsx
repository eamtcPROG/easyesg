import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryHistory, createRouter } from '@tanstack/react-router';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import {
  ADMIN_PERMISSION,
  type AdminRosterRow,
  type AdminSessionResponse,
  type ConsoleCategory,
  type ConsoleSupportRequest,
  type ContentConsole,
  type DataSubjectRequestRecord,
  type HelpSearchConsole,
  type IdentityProvider,
  type OrganizationRegisterRow,
  type SupportAccessLogEntry,
  type SystemAuditLogEntry,
} from '@easyesg/contracts';
import { routeTree } from '~/app/route-tree.gen';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats, messages } from '~/i18n';
import { ro } from './whole-catalogue';

/**
 * **Opening a record redraws the record and not the list** (task 278.4; `architecture.md` §12.5.6's task-278 row (4)) —
 * each list screen through its own route, since what used to change at every render was the route's callback, with the
 * api answered at `fetch`.
 *
 * Every table is counted as it draws, by its caption, and a table that draws again draws every row it holds. So one
 * opening is held against **every** table already on screen — A-08's log beside its roster, A-03's queue beneath its
 * items — with no list of them to keep. One callback that is new at each render is enough to fail it.
 */
const drawn = vi.hoisted(() => ({ captions: [] as ReactNode[] }));

vi.mock('@easyesg/ui', async (importOriginal) => {
  const ui = await importOriginal<typeof import('@easyesg/ui')>();
  return {
    ...ui,
    DataTable: (props: Parameters<typeof ui.DataTable>[0]): ReactNode => {
      drawn.captions.push(props.caption);
      return <ui.DataTable {...props} />;
    },
    IndexShell: (props: Parameters<typeof ui.IndexShell>[0]): ReactNode => {
      drawn.captions.push(props.caption);
      return <ui.IndexShell {...props} />;
    },
  };
});

/** A page of rows — enough that a list redrawn is a cost, and that the third of them is nobody's edge case. */
const ROWS = 20;
const AT = Date.UTC(2026, 11, 1, 9, 0);
const each = <TRow,>(row: (index: number) => TRow): TRow[] => Array.from({ length: ROWS }, (_, index) => row(index + 1));

const organizations = each(
  (n): OrganizationRegisterRow => ({
    id: `org-${n}`,
    name: `Organizația ${n}`,
    idno: null,
    registeredAt: AT,
    entityCount: 1,
    reportCount: 0,
    lastSignInAt: null,
  }),
);

const accounts = each(
  (n): AdminRosterRow => ({
    id: `acc-${n}`,
    kind: 'account',
    email: `operator-${n}@easyesg.md`,
    role: 'platform_administrator',
    consoleRoles: [],
    standing: 'active',
    lastSignInAt: null,
    expiresAt: null,
    supportAccessRequests: 0,
  }),
);

const logEntries = each(
  (n): SystemAuditLogEntry => ({
    id: `log-${n}`,
    occurredAt: AT,
    action: 'admin.sign_in.succeeded',
    actorId: 'acc-1',
    actorEmail: 'operator-1@easyesg.md',
    targetId: null,
    targetEmail: null,
    targetProvider: null,
    targetCategory: null,
    targetContent: null,
    reason: null,
  }),
);

const accessEntries = each(
  (n): SupportAccessLogEntry => ({
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    origin: 'operator_request',
    organizationId: `org-${n}`,
    organizationName: `Organizația ${n}`,
    requesterId: 'acc-1',
    requesterEmail: 'operator-1@easyesg.md',
    ticketReference: `SUP-${n}`,
    reason: 'Un motiv',
    report: null,
    state: 'ended',
    requestedAt: AT,
    lapsesAt: AT,
    grantedAt: AT,
    expiresAt: AT,
    decision: null,
    ended: null,
    accesses: [],
  }),
);

const categories = (
  [
    'reporting.manual_reminder',
    'reporting.report_update',
    'reporting.export_finished',
    'advisor.relationship',
  ] as const
).map(
  (categoryKey): ConsoleCategory => ({
    categoryKey,
    mandatory: false,
    addressNotice: false,
    cadence: null,
    inForce: {
      channels: ['in_app', 'email'],
      classification: 'optional',
      revision: 2,
      publishedAt: AT,
      publishedBy: null,
      previousRevision: 1,
      previous: { channels: ['in_app'], classification: 'optional' },
    },
    switchOffs: { inApp: 0, email: 0, people: 0 },
    wording: [],
  }),
);

const providers = (['google', 'microsoft'] as const).map(
  (provider): IdentityProvider => ({
    provider,
    enabled: false,
    clientId: 'un-client',
    issuer: 'https://accounts.google.com',
    scopes: ['openid'],
    redirectUris: [],
    revision: 3,
    enablementBlocker: null,
    secretHeld: true,
    secretSetting: 'AUTH_SOCIAL_GOOGLE_CLIENT_SECRET',
    linkedAccounts: 0,
    accountsWithoutOtherCredential: 0,
    changedByEmail: null,
    changedAt: AT,
  }),
);

const content: ContentConsole = {
  items: each((n) => ({
    kind: 'help_topic' as const,
    key: `subiect-${n}`,
    inForce: { revision: 1, payload: {}, publishedAt: AT, publishedBy: null, revertible: false },
    draft: null,
  })),
  fallbacks: [{ contentKey: 'subiect-1', locale: 'ru', occurrences: 4, firstSeenAt: AT, lastSeenAt: AT }],
  registration: { revision: 1, codes: ['ro'] },
};

const supportRequests = each(
  (n): ConsoleSupportRequest => ({
    id: `req-${n}`,
    reference: `SUP-${n}`,
    title: `Întrebarea ${n}`,
    status: 'open',
    changedAt: AT,
    topic: 'other',
    senderName: 'Ana Rusu',
    organizationName: null,
    sentAt: AT,
    sentSignedIn: false,
  }),
);

const helpSearches: HelpSearchConsole = {
  locale: 'ro',
  from: '2026-11-02',
  to: '2026-12-01',
  chips: [],
  frequent: each((n) => ({ words: `des ${n}`, searches: n, latestMatched: 1, lastSearchedAt: AT })),
  unanswered: each((n) => ({ words: `rar ${n}`, times: n, reports: 0, lastSearchedAt: AT })),
};

const day = { date: '2026-12-01', timezone: 'Europe/Chisinau' };
const dataRequests = each(
  (n): DataSubjectRequestRecord => ({
    id: `rec-${n}`,
    reference: `SUP-${n}`,
    kind: 'access',
    receivedOn: day,
    dueOn: day,
    fulfilledOn: day,
    late: false,
    categories: ['profile'],
    retained: [],
    recordedAt: AT,
    corrects: null,
    replacedAt: null,
  }),
);

const session: AdminSessionResponse = {
  account: { id: 'acc-1', email: 'operator-1@easyesg.md', role: 'platform_administrator' },
  expiresAt: AT,
  consoleRoles: [],
  permissions: Object.values(ADMIN_PERMISSION),
};

/** Three pages of whatever is listed, so a pager is drawn and turning it is a real change of address. */
const listOf = (rows: readonly unknown[]) => ({
  objects: rows,
  total: ROWS * 3,
  totalpages: 3,
  unfiltered: ROWS * 3,
  messages: [],
});
const objectOf = (object: unknown) => ({ object, messages: [] });

const ANSWERS: Readonly<Record<string, unknown>> = {
  '/auth/admin/session': objectOf(session),
  '/admin/organizations': listOf(organizations),
  '/admin/accounts': listOf(accounts),
  '/admin/audit-log': listOf(logEntries),
  '/admin/support-access': listOf(accessEntries),
  '/admin/support-access/with-requests': listOf([]),
  '/admin/notification-categories': listOf(categories),
  '/admin/identity-providers': listOf(providers),
  '/admin/content': objectOf(content),
  '/admin/help-searches': objectOf(helpSearches),
  '/admin/support-requests': listOf(supportRequests),
  '/admin/data-subject-requests': listOf(dataRequests),
};

const answer = (input: string): Promise<Response> => {
  const path = new URL(input).pathname.replace(/^\/api\/v1/u, '');
  // A record's own reads — its members, its entities — are the record's business: they answer empty.
  const body = ANSWERS[path] ?? listOf([]);
  return Promise.resolve(Response.json(body));
};

function openConsoleAt(address: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [address] }),
    context: { queryClient, openScreen: () => undefined },
  });
  render(
    <IntlProvider locale={CONSOLE_LOCALE} messages={messages} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </IntlProvider>,
  );
}

/** What an answer starts — a read landing, a dialogue mounting — has been drawn. */
const settled = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

/** The tables an act draws again, of those on screen before it. */
async function redrawnBy(act: () => Promise<unknown>): Promise<readonly ReactNode[]> {
  await settled();
  const before = drawn.captions.length;
  const onScreen = new Set(drawn.captions);
  // Nothing counted would be nothing proven.
  expect(onScreen.size).toBeGreaterThan(0);
  await act();
  await settled();
  return drawn.captions.slice(before).filter((caption) => onScreen.has(caption));
}

beforeEach(() => {
  drawn.captions = [];
  vi.stubGlobal('fetch', vi.fn(answer));
  vi.stubGlobal('scrollTo', () => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const SCREENS: readonly { readonly screen: string; readonly address: string; readonly opens: RegExp }[] = [
  { screen: 'A-02', address: '/organizations', opens: /^Vedeți Organizația 3$/u },
  { screen: 'A-03', address: '/content', opens: /^Editați subiect-3$/u },
  { screen: 'A-07', address: '/support-access', opens: /^Vedeți cererea pentru Organizația 3 /u },
  { screen: 'A-08', address: '/accounts', opens: /^Vedeți operator-3@/u },
  { screen: 'A-17', address: '/notification-templates', opens: /^Editați Mementouri$/u },
  { screen: 'A-18', address: '/identity-providers', opens: /^Editați Google$/u },
  { screen: 'A-22, data requests', address: '/support-requests?view=data', opens: /^Corectați înregistrarea SUP-3 /u },
  { screen: 'A-23', address: '/help-searches', opens: /^Arătați cititorilor „des 3”$/u },
];

describe('a list behind an open record (task 278.4)', () => {
  it.each(SCREENS)('$screen draws no table again as a record opens, or as it closes', async ({ address, opens }) => {
    const user = userEvent.setup();
    openConsoleAt(address);
    const opener = await screen.findByRole('button', { name: opens });

    expect(
      await redrawnBy(async () => {
        await user.click(opener);
        await screen.findByRole('dialog');
      }),
    ).toEqual([]);

    expect(
      await redrawnBy(async () => {
        await user.keyboard('{Escape}');
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      }),
    ).toEqual([]);
  });

  it('A-22 draws no table again as a row’s menu opens its dialogue', async () => {
    const user = userEvent.setup();
    openConsoleAt('/support-requests');
    const menu = await screen.findByRole('button', { name: 'Mai multe acțiuni pentru SUP-3' });

    expect(
      await redrawnBy(async () => {
        await user.click(menu);
        await user.click(await screen.findByRole('menuitem', { name: 'Înregistrați cererea privind datele…' }));
        await screen.findByRole('dialog');
      }),
    ).toEqual([]);
  });

  it('A-08 turns the log’s page and draws the log, and not the roster above it', async () => {
    const user = userEvent.setup();
    openConsoleAt('/accounts');
    const next = await screen.findByRole('button', { name: 'Pagina următoare' });

    const redrawn = await redrawnBy(() => user.click(next));
    expect(new Set(redrawn)).toEqual(new Set([ro.platform.accounts.log.caption]));
  });
});
