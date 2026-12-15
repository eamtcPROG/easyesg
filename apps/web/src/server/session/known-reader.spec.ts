import { ACTING_ROLE, MEMBERSHIP_ROLE } from '@easyesg/contracts';
import { describe, expect, it, vi } from 'vitest';
import { readActiveMembership } from '@/server/data/memberships';
import { knownReaderOf } from './known-reader';

vi.mock('server-only', () => ({}));
vi.mock('./session', () => ({}));
vi.mock('@/server/data/memberships', () => ({ readActiveMembership: vi.fn() }));
const membership = vi.mocked(readActiveMembership);

/** The signed-in reader S-32 and S-34 name (tasks 77, 236, 275.1), started by the route and awaited by the section. */
const SESSION = { account: { id: 'a1', displayName: 'Ana Popescu', email: 'ana@example.md' } } as never;

describe('knownReaderOf', () => {
  it('names the account from the session, and the organization and the role from the membership', async () => {
    membership.mockResolvedValue({ organizationName: 'Lina', role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR } as never);
    await expect(knownReaderOf(SESSION)).resolves.toEqual({
      accountId: 'a1',
      name: 'Ana Popescu',
      email: 'ana@example.md',
      organizationName: 'Lina',
      role: MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR,
    });
  });

  it('names no role for a monitor’s officer, and no organization where none is bound', async () => {
    membership.mockResolvedValue({ organizationName: 'Lina', role: ACTING_ROLE.MONITOR } as never);
    await expect(knownReaderOf(SESSION)).resolves.toMatchObject({ organizationName: 'Lina', role: null });
    membership.mockResolvedValue(null);
    await expect(knownReaderOf(SESSION)).resolves.toMatchObject({ organizationName: null, role: null });
  });

  it('keeps a refusal for whoever awaits it, and reports none before anybody does', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    membership.mockRejectedValue(new Error('sent to sign in'));

    const reader = knownReaderOf(SESSION);
    // Past the point where Node calls a rejection nobody has awaited unhandled, as a section rendered later would be.
    await new Promise((resolve) => setTimeout(resolve, 5));
    process.off('unhandledRejection', unhandled);

    expect(unhandled).not.toHaveBeenCalled();
    await expect(reader).rejects.toThrow('sent to sign in');
  });
});
