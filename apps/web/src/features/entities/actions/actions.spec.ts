import { PROBLEM_TYPE } from '@easyesg/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';

/**
 * What S-13's activity search answers and logs when it fails. The picker tells *nothing matches* from *could not
 * search* by this answer alone, and the server's log is the only place the reason is kept.
 */
const getList = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));
vi.mock('@/server/api/api-client', () => ({ api: { getList } }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import { searchActivityCodesAction } from './actions';

const BREAD = { key: '2.1:10.71', code: '10.71', label: 'Fabricarea pâinii', successors: null };
const logged: string[] = [];

beforeEach(() => {
  getList.mockReset();
  logged.length = 0;
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    logged.push(JSON.stringify(args));
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('searchActivityCodesAction', () => {
  it('answers what matched, and nothing where nothing did, logging neither', async () => {
    getList.mockResolvedValueOnce({ status: API_OUTCOME.Ok, value: { items: [BREAD] } });
    getList.mockResolvedValueOnce({ status: API_OUTCOME.Ok, value: { items: [] } });

    await expect(searchActivityCodesAction('pâine')).resolves.toEqual([BREAD]);
    await expect(searchActivityCodesAction('zzz')).resolves.toEqual([]);
    expect(getList).toHaveBeenCalledWith('/entities/nace-codes?q=p%C3%A2ine');
    expect(logged).toEqual([]);
  });

  it('answers null for a refusal, and logs which one without what was typed', async () => {
    getList.mockResolvedValue({
      status: API_OUTCOME.Problem,
      problem: { type: PROBLEM_TYPE.MembershipRequired, status: 403, detail: 'Un detaliu', correlationId: 'c-42' },
    });

    await expect(searchActivityCodesAction('brutarie')).resolves.toBeNull();

    expect(logged).toHaveLength(1);
    expect(logged[0]).toContain(PROBLEM_TYPE.MembershipRequired);
    expect(logged[0]).toContain('403');
    expect(logged[0]).toContain('c-42');
    expect(logged[0]).not.toContain('brutarie');
    expect(logged[0]).not.toContain('Un detaliu');
  });

  it('answers null for an api that was not reached, whose reason the api client has already logged', async () => {
    getList.mockResolvedValue({ status: API_OUTCOME.Unreachable });

    await expect(searchActivityCodesAction('brutarie')).resolves.toBeNull();
    expect(logged).toEqual([]);
  });
});
