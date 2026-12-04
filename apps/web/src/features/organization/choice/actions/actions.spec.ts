import { PROBLEM_TYPE } from '@easyesg/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';

/**
 * S-37's choice through the switch's own seam (task 267; §12.5.6's task-267 row (2)). The mock offers `switchingApi`
 * alone, so a choice moved back onto `api` — whose refusal of an entry into a client would send the reader to S-37
 * saying *taken out* of a client they never entered — has no `put` to call and fails here.
 */
const put = vi.hoisted(() => vi.fn());
const redirect = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));
vi.mock('@/server/api/api-client', () => ({ switchingApi: { put } }));
vi.mock('@/i18n/navigation', () => ({ redirect }));
vi.mock('next/cache', () => ({ revalidatePath }));
vi.mock('next-intl/server', () => ({ getLocale: () => Promise.resolve('ro') }));

import { chooseOrganizationAction } from './actions';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('chooseOrganizationAction (task 83.3; task 267)', () => {
  it('hands the switch’s refusal back to the list, moving nothing', async () => {
    const refusal = {
      status: API_OUTCOME.Problem,
      problem: { type: PROBLEM_TYPE.AdvisorAccessRefused, status: 403, extensions: { standing: 'revoked' } },
    };
    put.mockResolvedValue(refusal);

    await expect(chooseOrganizationAction({ organizationId: 'client' })).resolves.toBe(refusal);
    expect(put).toHaveBeenCalledWith('/session/organization', { organizationId: 'client' });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('goes on to the address asked for once the switch answers', async () => {
    put.mockResolvedValue({ status: API_OUTCOME.Ok, value: undefined, messages: [] });

    await chooseOrganizationAction({ organizationId: 'firm', returnTo: '/clients/request' });

    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(redirect).toHaveBeenCalledWith({ href: '/clients/request', locale: 'ro' });
  });
});
