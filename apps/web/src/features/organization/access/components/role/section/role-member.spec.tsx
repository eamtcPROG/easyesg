import { MEMBERSHIP_ROLE } from '@easyesg/contracts';
import { DEFAULT_PAGE_SIZE } from '@easyesg/ui';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import { usageRegion } from '@/lib/usage-region';
import ro from '@/messages/ro.json';
import { changeMemberRoleAction } from '../../../actions/actions';
import { ACCESS_ROW_KIND, ACCESS_STANDING, DEFAULT_ACCESS_VIEW, type MemberRow } from '../../../tools/access';
import { NOTICE_REGION } from '../../../tools/access-state';
import { FIRM_ARM } from '../../../tools/firm-staff';
import { AccessProvider } from '../../shared/access-context';
import { AccessNotice } from '../../shared/access-notice';
import { PeopleProvider } from '../../shared/people-context';
import { RoleMember } from './role-member';

/**
 * A member's role changed in a dialogue (task 289): what each role may do said beside it, the change sent as chosen, a
 * refusal kept with the choice — and the arms a journey reaches only by contriving them: the only administrator, and an
 * address naming nobody whose role is a member's.
 */
vi.mock('../../../actions/actions', () => ({ changeMemberRoleAction: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

let address = new URLSearchParams();
vi.mock('next/navigation', () => ({ useSearchParams: () => address }));

const change = vi.mocked(changeMemberRoleAction);
const words = ro.organization.access.roleDialog;
const ROLES = ro.organization.access.roles;

/** An option's name carries what it says beneath it, so it is found by how it starts. */
const radio = (role: string) => screen.getByRole('radio', { name: new RegExp(`^${role}`, 'u') });

const member = (id: string, displayName: string, role: MemberRow['role']): MemberRow => ({
  kind: ACCESS_ROW_KIND.MEMBER,
  id,
  accountId: `a-${id}`,
  email: `${id}@example.md`,
  displayName,
  role,
  standing: ACCESS_STANDING.ACTIVE,
  emailSuppressed: false,
  lastActiveAt: null,
  joinedAt: 0,
});

const ana = member('ana', 'Ana Popescu', MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR);
const ivan = member('ivan', 'Ivan Rusu', MEMBERSHIP_ROLE.VIEWER);

const open = (person: string, administrators = 1) => {
  address = new URLSearchParams({ panel: 'role', person });
  window.history.replaceState(null, '', `/organization/users?${address}`);
  render(
    <NextIntlClientProvider
      locale="ro"
      timeZone="Europe/Chisinau"
      messages={{ organization: ro.organization, identity: ro.identity, forms: ro.forms, chrome: ro.chrome }}
    >
      <AccessProvider>
        <PeopleProvider
          page={{ rows: [ana, ivan], matched: 2, total: 2, page: 1, pageSize: DEFAULT_PAGE_SIZE, administrators }}
          view={DEFAULT_ACCESS_VIEW}
          seats={usageRegion({ allowance: 10, used: 2 })}
          firm={{ arm: FIRM_ARM.NOT_FIRM }}
          selfAccountId="a-ana"
        >
          <AccessNotice region={NOTICE_REGION.LIST} />
          <RoleMember />
        </PeopleProvider>
      </AccessProvider>
    </NextIntlClientProvider>,
  );
};

beforeEach(() => {
  change.mockReset();
});

describe('RoleMember (task 289; UC-62, UC-64)', () => {
  it('starts from the role held, says what each may do, and sends the one chosen', async () => {
    change.mockResolvedValue({ status: API_OUTCOME.Ok, value: null, messages: [] });
    open('ivan');

    expect(screen.getByRole('dialog', { name: words.heading.replace('{name}', 'Ivan Rusu') })).toBeInTheDocument();
    expect(radio(ROLES.viewer)).toBeChecked();
    for (const description of Object.values(ro.organization.access.roleDescriptions)) {
      expect(screen.getByText(description)).toBeInTheDocument();
    }

    await userEvent.click(radio(ROLES.editor));
    await userEvent.click(screen.getByRole('button', { name: words.submit }));

    expect(change).toHaveBeenCalledWith({ membershipId: 'ivan', role: MEMBERSHIP_ROLE.EDITOR });
    expect(
      await screen.findByText(
        ro.organization.access.roleChanged.replace('{email}', 'ivan@example.md').replace('{role}', ROLES.editor),
      ),
    ).toBeInTheDocument();
  });

  it('asks nothing of the api for the role already held', async () => {
    open('ivan');
    await userEvent.click(screen.getByRole('button', { name: words.submit }));
    expect(change).not.toHaveBeenCalled();
  });

  it('says a refusal above the choice it refused, and keeps the choice', async () => {
    change.mockResolvedValue({
      status: API_OUTCOME.Problem,
      problem: { type: 'about:blank', title: 'Rolul nu a putut fi schimbat.', status: 409 },
    });
    open('ivan');
    await userEvent.click(radio(ROLES.editor));
    await userEvent.click(screen.getByRole('button', { name: words.submit }));

    expect(screen.getByRole('dialog')).toContainElement(await screen.findByText('Rolul nu a putut fi schimbat.'));
    expect(radio(ROLES.editor)).toBeChecked();
  });

  it('tells the only administrator why theirs cannot change, and offers it once there is another', () => {
    open('ana');
    expect(screen.getByText(words.onlyAdministrator.body)).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('offers an administrator’s role to change where another administrator remains', () => {
    open('ana', 2);
    expect(radio(ROLES.organization_administrator)).toBeChecked();
  });

  it('says an address naming nobody on the page names nobody', () => {
    open('m-404');
    expect(screen.getByRole('dialog', { name: words.headingAnyone })).toBeInTheDocument();
    expect(screen.getByText(words.unknownPerson.body)).toBeInTheDocument();
  });
});
