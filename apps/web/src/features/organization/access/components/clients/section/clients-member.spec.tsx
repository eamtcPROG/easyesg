import { DEFAULT_PAGE_SIZE } from '@easyesg/ui';
import { MEMBERSHIP_ROLE } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { formats } from '@/i18n/formats';
import { API_OUTCOME } from '@/lib/api-outcome';
import { setOfficerClientsAction, setStaffClientsAction } from '../../../actions/actions';
import { ACCESS_ROW_KIND, ACCESS_STANDING, DEFAULT_ACCESS_VIEW, type AccessPage, type AccessRow } from '../../../tools/access';
import { FIRM_ARM, type FirmRegion } from '../../../tools/firm-staff';
import { usageRegion } from '@/lib/usage-region';
import { AccessNotice } from '../../shared/access-notice';
import { NOTICE_REGION } from '../../../tools/access-state';
import { AccessProvider } from '../../shared/access-context';
import { PeopleProvider } from '../../shared/people-context';
import { ClientsMember } from './clients-member';

/**
 * An advisory firm's colleague's clients (task 116.6): the dialogue's arms, the choice it starts from — the scope as
 * read, none by default — and what *save* hands the action. The browser cannot reach the arms that need a read to fail
 * or an address naming someone the list does not hold; this does.
 */
vi.mock('../../../actions/actions', () => ({
  setStaffClientsAction: vi.fn(),
  setOfficerClientsAction: vi.fn(),
  sendReminderAction: vi.fn(),
  inviteMemberAction: vi.fn(),
  changeMemberRoleAction: vi.fn(),
  removeMemberAction: vi.fn(),
  resendInvitationAction: vi.fn(),
  revokeInvitationAction: vi.fn(),
}));

vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

let address = new URLSearchParams();
vi.mock('next/navigation', () => ({ useSearchParams: () => address }));

const IVAN = 'account-ivan';
const ANA = 'account-ana';

beforeEach(() => {
  vi.mocked(setStaffClientsAction).mockReset();
  vi.mocked(setOfficerClientsAction).mockReset();
  address = new URLSearchParams(`panel=clients&person=${IVAN}`);
  window.history.replaceState(null, '', `/organization/users?panel=clients&person=${IVAN}`);
});

const member = ({
  accountId,
  displayName,
  role,
}: {
  accountId: string;
  displayName: string;
  role: AccessRow['role'];
}): AccessRow => ({
  kind: ACCESS_ROW_KIND.MEMBER,
  id: `membership-${accountId}`,
  accountId,
  email: `${accountId}@example.md`,
  displayName,
  role,
  standing: ACCESS_STANDING.ACTIVE,
  emailSuppressed: false,
  lastActiveAt: null,
  joinedAt: 0,
});

const page: AccessPage = {
  rows: [
    member({ accountId: ANA, displayName: 'Ana Popescu', role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR }),
    member({ accountId: IVAN, displayName: 'Ivan Rusu', role: MEMBERSHIP_ROLE.EDITOR }),
  ],
  matched: 2,
  total: 2,
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  administrators: 1,
};

const READY = (scopes: Record<string, readonly string[]> = {}): FirmRegion => ({
  arm: FIRM_ARM.READY,
  follower: 'advisor',
  clients: [
    { id: 'client-lina', name: 'Brutăria Lina', waiting: false },
    { id: 'client-nord', name: 'Vinăria Nord', waiting: true },
  ],
  scopes,
});

const words = ro.organization.access.clientsDialog;

const open = (firm: FirmRegion) =>
  render(
    <NextIntlClientProvider
      locale="ro"
      formats={formats}
      timeZone="Europe/Chisinau"
      messages={{ organization: ro.organization, identity: ro.identity, forms: ro.forms, chrome: ro.chrome }}
    >
      <AccessProvider>
        <PeopleProvider page={page} view={DEFAULT_ACCESS_VIEW} seats={usageRegion({ allowance: 10, used: 2 })} firm={firm} selfAccountId={ANA}>
          <AccessNotice region={NOTICE_REGION.LIST} />
          <ClientsMember />
        </PeopleProvider>
      </AccessProvider>
    </NextIntlClientProvider>,
  );

describe('ClientsMember — a colleague’s clients (task 116.6)', () => {
  it('starts from none, marks a client still waiting, and saves exactly what is ticked in the firm’s order', async () => {
    vi.mocked(setStaffClientsAction).mockResolvedValue({ status: API_OUTCOME.Ok, value: null, messages: [] });
    open(READY());

    expect(screen.getByRole('dialog', { name: words.heading.replace('{name}', 'Ivan Rusu') })).toBeInTheDocument();
    const lina = screen.getByRole('checkbox', { name: 'Brutăria Lina' });
    const nord = screen.getByRole('checkbox', { name: 'Vinăria Nord' });
    expect(lina).not.toBeChecked();
    expect(nord).not.toBeChecked();
    expect(screen.getByText(words.waiting)).toBeInTheDocument();

    await userEvent.click(nord);
    await userEvent.click(lina);
    await userEvent.click(screen.getByRole('button', { name: words.submit }));

    expect(setStaffClientsAction).toHaveBeenCalledWith({ accountId: IVAN, clientOrganizationIds: ['client-lina', 'client-nord'] });
    expect(await screen.findByText(words.saved.replace('{name}', 'Ivan Rusu'))).toBeInTheDocument();
  });

  it('starts from the scope as read, and an empty choice takes the colleague off every client', async () => {
    vi.mocked(setStaffClientsAction).mockResolvedValue({ status: API_OUTCOME.Ok, value: null, messages: [] });
    open(READY({ [IVAN]: ['client-nord'] }));

    const nord = screen.getByRole('checkbox', { name: 'Vinăria Nord' });
    expect(nord).toBeChecked();
    await userEvent.click(nord);
    await userEvent.click(screen.getByRole('button', { name: words.submit }));

    expect(setStaffClientsAction).toHaveBeenCalledWith({ accountId: IVAN, clientOrganizationIds: [] });
  });

  it('offers no form for the administrator, whom no scope binds, nor when the clients could not be read', () => {
    address = new URLSearchParams(`panel=clients&person=${ANA}`);
    const { unmount } = open(READY());
    expect(screen.getByText(words.unknownPerson.body)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).toBeNull();
    unmount();

    address = new URLSearchParams(`panel=clients&person=${IVAN}`);
    open({ arm: FIRM_ARM.UNREADABLE, follower: 'advisor' });
    expect(screen.getByText(words.unavailable.body)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('tells a firm with no client where clients come from, and draws nothing for a company', () => {
    const { unmount } = open({ arm: FIRM_ARM.READY, follower: 'advisor', clients: [], scopes: {} });
    expect(screen.getByText(words.noClients.body)).toBeInTheDocument();
    unmount();

    open({ arm: FIRM_ARM.NOT_FIRM });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

/** A monitoring organization's officer (task 245.3; FR-214): the same dialogue, *all clients* first and the default. */
const MONITOR = (scopes: Record<string, readonly string[]> = {}): FirmRegion => ({
  arm: FIRM_ARM.READY,
  follower: 'monitor',
  clients: [
    { id: 'client-lina', name: 'Brutăria Lina', waiting: false },
    { id: 'client-nord', name: 'Vinăria Nord', waiting: true },
  ],
  scopes,
});

const officer = ro.organization.access.officerDialog;

describe('ClientsMember — an officer’s clients (task 245.3)', () => {
  it('starts from every client for an officer no limit names, and lifts nothing by saving it as it is', async () => {
    vi.mocked(setOfficerClientsAction).mockResolvedValue({ status: API_OUTCOME.Ok, value: null, messages: [] });
    open(MONITOR());

    expect(screen.getByRole('dialog', { name: officer.heading.replace('{name}', 'Ivan Rusu') })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: officer.all })).toBeChecked();
    // Every client is followed, so the list of single clients is not offered.
    expect(screen.queryByRole('checkbox', { name: 'Brutăria Lina' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: officer.submit }));
    expect(setOfficerClientsAction).toHaveBeenCalledWith({ accountId: IVAN, clientOrganizationIds: null });
    expect(setStaffClientsAction).not.toHaveBeenCalled();
    expect(await screen.findByText(officer.saved.replace('{name}', 'Ivan Rusu'))).toBeInTheDocument();
  });

  it('limits an officer to exactly the clients ticked once *all clients* is cleared, none included', async () => {
    vi.mocked(setOfficerClientsAction).mockResolvedValue({ status: API_OUTCOME.Ok, value: null, messages: [] });
    open(MONITOR());

    await userEvent.click(screen.getByRole('checkbox', { name: officer.all }));
    const nord = screen.getByRole('checkbox', { name: 'Vinăria Nord' });
    expect(nord).not.toBeChecked();
    expect(screen.getByText(officer.waiting)).toBeInTheDocument();
    await userEvent.click(nord);
    await userEvent.click(screen.getByRole('button', { name: officer.submit }));

    expect(setOfficerClientsAction).toHaveBeenCalledWith({ accountId: IVAN, clientOrganizationIds: ['client-nord'] });
  });

  it('starts from the limit as read, and ticking *all clients* lifts it', async () => {
    vi.mocked(setOfficerClientsAction).mockResolvedValue({ status: API_OUTCOME.Ok, value: null, messages: [] });
    open(MONITOR({ [IVAN]: ['client-lina'] }));

    expect(screen.getByRole('checkbox', { name: officer.all })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Brutăria Lina' })).toBeChecked();
    await userEvent.click(screen.getByRole('checkbox', { name: officer.all }));
    await userEvent.click(screen.getByRole('button', { name: officer.submit }));

    expect(setOfficerClientsAction).toHaveBeenCalledWith({ accountId: IVAN, clientOrganizationIds: null });
  });

  it('says so in the officer’s words when the monitor has no client yet or its clients could not be read', () => {
    const { unmount } = open({ arm: FIRM_ARM.READY, follower: 'monitor', clients: [], scopes: {} });
    expect(screen.getByText(officer.noClients.body)).toBeInTheDocument();
    unmount();

    open({ arm: FIRM_ARM.UNREADABLE, follower: 'monitor' });
    expect(screen.getByText(officer.unavailable.body)).toBeInTheDocument();
  });
});

