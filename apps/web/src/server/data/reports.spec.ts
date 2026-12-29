import { beforeEach, describe, expect, it, vi } from 'vitest';

// Throws outside a React Server environment by design; `wizard.spec.ts` records the same.
vi.mock('server-only', () => ({}));

// `vi.hoisted` because `vi.mock` is hoisted above the imports: a bare `const` above it is still in
// the temporal dead zone when the factory runs. Typed, so the mock cannot drift from the seam it
// stands in for — `unknown[]` plus a spread was the first draft and returned `any`.
const { getList } = vi.hoisted(() => ({
  getList: vi.fn<(path: string) => Promise<unknown>>(),
}));

vi.mock('../api/api-client', () => ({ api: { getList } }));

import { ENTITY_STATUS, PROBLEM_TYPE } from '@easyesg/contracts';
import { API_OUTCOME } from '@/lib/api-outcome';
import { readReportCreation, readReportList } from './reports';
import { TENANT_READ } from './tenant-read';

/**
 * The reports seam (tasks 32.2.2, 32.3, 312).
 *
 * The refusal arms are asserted because `FORBIDDEN` and `UNREACHABLE` are different screens, and nothing else in the
 * tree tells them apart. Which years a report can be started for is `offered-years.ts`'s rule and its spec's; what is
 * held here is that a year's report and its lock reach it.
 */
const ok = <T,>(items: readonly T[]) => ({
  status: API_OUTCOME.Ok,
  value: { items, total: items.length },
});

/**
 * **Keyed on the problem TYPE, never the status** — `tenant-read.ts`'s own rule, and the reason this
 * fixture takes one: `401` means both "no session" and "wrong password", and a spec that asserted a
 * status would pass against a seam that had stopped reading the type at all.
 */
const refusal = (type: string) => ({
  status: API_OUTCOME.Problem,
  problem: { status: 403, type, title: 'no' },
});

const unreachable = { status: API_OUTCOME.Unreachable } as const;

const period = (over: Record<string, unknown> = {}) => ({
  id: 'p1',
  reportingEntityId: 'e1',
  fiscalYear: 2026,
  periodStart: { date: '2026-01-01', timezone: 'Europe/Chisinau' },
  periodEnd: { date: '2026-12-31', timezone: 'Europe/Chisinau' },
  dueDate: null,
  templateVersion: '1.3.0',
  taxonomyVersion: '2026-05-01',
  priorPeriodId: null,
  entitySnapshotId: null,
  lockedAt: null,
  lockedBy: null,
  createdAt: 1,
  updatedAt: 2,
  ...over,
});

const report = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  reportingPeriodId: 'p1',
  scope: 'basic',
  status: 'open',
  templateVersion: '1.3.0',
  taxonomyVersion: '2026-05-01',
  createdAt: 1,
  updatedAt: 2,
  subject: {
    reportingEntityId: 'e1',
    entityName: 'Aurora SRL',
    fiscalYear: 2026,
    periodStart: { date: '2026-01-01', timezone: 'Europe/Chisinau' },
    periodEnd: { date: '2026-12-31', timezone: 'Europe/Chisinau' },
    dueDate: null,
  },
  ...over,
});

beforeEach(() => {
  getList.mockReset();
});

describe('readReportList', () => {
  it('answers rows for a member', async () => {
    getList.mockResolvedValueOnce(ok([report()]));
    const read = await readReportList();

    expect(read.status).toBe(TENANT_READ.READY);
    expect(read.status === TENANT_READ.READY && read.rows[0].entityName).toBe('Aurora SRL');
  });

  /** A 403 is a different screen from a network failure — one names a boundary, one offers a retry. */
  it('tells a permission refusal apart from an unreachable service', async () => {
    getList.mockResolvedValueOnce(refusal(PROBLEM_TYPE.InsufficientRole));
    expect((await readReportList()).status).toBe(TENANT_READ.FORBIDDEN);

    // The second permission cause: several memberships and no stated preference resolves no
    // organization, so a `@RequiresRole` route answers `membership-required` rather than a role
    // refusal — one fact to the reader, and both must reach the same screen.
    getList.mockResolvedValueOnce(refusal(PROBLEM_TYPE.MembershipRequired));
    expect((await readReportList()).status).toBe(TENANT_READ.FORBIDDEN);

    // Any other problem is not a boundary — it is a failure with a retry. Asserted with a type
    // that is real and is NOT in the permission list, so the negative half cannot pass by typo.
    getList.mockResolvedValueOnce(refusal(PROBLEM_TYPE.AccountLocked));
    expect((await readReportList()).status).toBe(TENANT_READ.UNREACHABLE);

    getList.mockResolvedValueOnce(unreachable);
    expect((await readReportList()).status).toBe(TENANT_READ.UNREACHABLE);
  });
});

describe('readReportCreation', () => {
  const held = { idno: '1003600158022', legalForm: 'srl', naceCodes: ['2:10.71'] };
  const alfa = { id: 'e1', name: 'Aurora SRL', status: ENTITY_STATUS.ACTIVE, ...held };

  it('reads the companies and every period of theirs together, neither waiting on the other', () => {
    getList.mockReturnValue(new Promise(() => undefined));

    void readReportCreation();

    expect(getList.mock.calls.map(([path]) => path)).toEqual(['/entities', '/periods']);
  });

  /**
   * FR-20 and §12.5.6's task-187 row: an archived company takes no report and is not offered. In the api's order, which
   * `GET /entities` collates by name (OQ-61): the stub answers out of name order, so a second sort here turns this red.
   */
  it('offers the active companies in the api’s order, each with what its record lacks', async () => {
    getList
      .mockResolvedValueOnce(
        ok([
          { id: 'e2', name: 'Zorile SRL', status: ENTITY_STATUS.ACTIVE, ...held, legalForm: null },
          { id: 'e3', name: 'Veche SRL', status: ENTITY_STATUS.ARCHIVED, ...held },
          alfa,
        ]),
      )
      .mockResolvedValueOnce(ok([]));

    const read = await readReportCreation();
    expect(read.status === TENANT_READ.READY && read.entities).toEqual([
      { id: 'e2', name: 'Zorile SRL', missing: ['legal_form'] },
      { id: 'e1', name: 'Aurora SRL', missing: [] },
    ]);
  });

  /** A period holds one report and a locked one takes none (FR-26, UC-18) — said of the year, never by leaving it out. */
  it('hands on a year that has a report and one that is locked, each marked', async () => {
    getList
      .mockResolvedValueOnce(ok([alfa]))
      .mockResolvedValueOnce(
        ok([
          period({ id: 'free', report: null }),
          period({ id: 'taken', report: report() }),
          period({ id: 'locked', report: null, lockedAt: 1_787_000_000_000 }),
        ]),
      );

    const read = await readReportCreation();
    expect(
      read.status === TENANT_READ.READY && read.periods.map(({ id, reported, locked }) => [id, reported, locked]),
    ).toEqual([
      ['free', false, false],
      ['taken', true, false],
      ['locked', false, true],
    ]);
  });

  /**
   * **"No year is open" and "we could not ask" are different answers**: read as the first, a failed period read would
   * offer to open a year that already has its report.
   */
  it('reports unreachable when either read fails', async () => {
    getList.mockResolvedValueOnce(ok([alfa])).mockResolvedValueOnce(unreachable);
    expect((await readReportCreation()).status).toBe(TENANT_READ.UNREACHABLE);

    getList.mockResolvedValueOnce(unreachable).mockResolvedValueOnce(ok([]));
    expect((await readReportCreation()).status).toBe(TENANT_READ.UNREACHABLE);
  });

  it('reports a permission refusal from either read', async () => {
    getList.mockResolvedValueOnce(refusal(PROBLEM_TYPE.InsufficientRole)).mockResolvedValueOnce(ok([]));
    expect((await readReportCreation()).status).toBe(TENANT_READ.FORBIDDEN);

    getList.mockResolvedValueOnce(ok([alfa])).mockResolvedValueOnce(refusal(PROBLEM_TYPE.MembershipRequired));
    expect((await readReportCreation()).status).toBe(TENANT_READ.FORBIDDEN);
  });
});
