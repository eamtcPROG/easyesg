import { PROBLEM_TYPE } from '@easyesg/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';

/**
 * The switcher's write through the switch's own seam (task 267; §12.5.6's task-267 row (2)). `api` here offers the
 * landing's two reads and no `put`, so a switch moved back onto `api` — whose refusal of an entry into a client would
 * send the reader to S-37 from a switch that moved nothing — fails here.
 */
const put = vi.hoisted(() => vi.fn());
const get = vi.hoisted(() => vi.fn());
const getList = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));
vi.mock('@/server/api/api-client', () => ({ api: { get, getList }, switchingApi: { put } }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import { switchOrganizationAction } from './actions';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('switchOrganizationAction (task 83.2; task 267)', () => {
  it('hands the switch’s refusal back to the switcher, probing no landing', async () => {
    const refusal = {
      status: API_OUTCOME.Problem,
      problem: { type: PROBLEM_TYPE.AdvisorAccessRefused, status: 403, extensions: { standing: 'revoked' } },
    };
    put.mockResolvedValue(refusal);

    await expect(switchOrganizationAction({ organizationId: 'client', from: '/home' })).resolves.toBe(refusal);
    expect(put).toHaveBeenCalledWith('/session/organization', { organizationId: 'client' });
    expect(get).not.toHaveBeenCalled();
    expect(getList).not.toHaveBeenCalled();
  });
});
