import { SHARED_REPORT_STATE } from '../models/shared-copy.model';
import {
  aSharedRequest,
  aSource,
  COPY_CLIENT,
  COPY_MONITOR,
  ENERGY,
  FakeCopySource,
  FakeCopyStore,
  HEADCOUNT,
  NestedWork,
  OTHER_CLIENT,
  RecordingCopyMetrics,
} from '../testing/shared-copy.fakes';
import { KeepSharedCopyInStep } from './keep-shared-copy-in-step.use-case';

const STALE_SINCE_MICROS = 1_796_342_400_000_000;
const FILED_ON = { date: '2027-04-20', timezone: 'Europe/Chisinau' };

describe('KeepSharedCopyInStep (task 249.1, 249.2; FR-229; UC-234 steps 1 … 4)', () => {
  const build = () => {
    const work = new NestedWork();
    const store = new FakeCopyStore(work);
    const source = new FakeCopySource(work);
    const metrics = new RecordingCopyMetrics();
    const keep = new KeepSharedCopyInStep(work, store, source, metrics);
    const run = (relationshipId = 'relationship-1') =>
      keep.execute({ monitorOrganizationId: COPY_MONITOR, relationshipId, staleSinceMicros: STALE_SINCE_MICROS });
    return { work, store, source, metrics, run };
  };

  it('copies a shared report’s figures and progress row, reading the report bound to its client alone (AC-1, AC-2)', async () => {
    const { work, store, source, metrics, run } = build();
    const request = aSharedRequest();
    store.sharedNow = [request];
    source.reports.set(request.reportId, { clientOrganizationId: COPY_CLIENT, source: aSource({ figures: [ENERGY, HEADCOUNT] }) });

    expect(await run()).toEqual({ written: 1, removed: 0 });
    expect(store.copies.get(request.requestId)).toMatchObject({
      reportId: request.reportId,
      report: { state: SHARED_REPORT_STATE.DRAFT, completionPercent: 50 },
      figures: [ENERGY, HEADCOUNT],
    });
    expect(work.units).toEqual([COPY_MONITOR, COPY_CLIENT]);
    expect(store.holds).toEqual(['relationship-1']);
    expect(metrics.copies).toEqual([STALE_SINCE_MICROS]);
  });

  it('rewrites the copy whole from the source as it is now — a value changed, a figure cleared, the mark set', async () => {
    const { store, source, run } = build();
    const request = aSharedRequest();
    store.sharedNow = [request];
    store.seed(request, aSource({ figures: [ENERGY, HEADCOUNT] }));
    source.reports.set(request.reportId, {
      clientOrganizationId: COPY_CLIENT,
      source: aSource({ filedOn: FILED_ON, figures: [{ ...ENERGY, value: '130' }] }),
    });

    await run();
    expect(store.copies.get(request.requestId)).toMatchObject({
      report: { state: SHARED_REPORT_STATE.FILED, filedOn: FILED_ON },
      figures: [{ ...ENERGY, value: '130' }],
    });
  });

  it('removes the copy of what is no longer shared — revoked, withdrawn or un-named — and keeps another relationship’s (AC-3)', async () => {
    const { store, run } = build();
    const gone = aSharedRequest();
    const elsewhere = aSharedRequest({ requestId: 'request-2', relationshipId: 'relationship-2', clientOrganizationId: OTHER_CLIENT });
    store.seed(gone, aSource());
    store.seed(elsewhere, aSource());
    store.sharedNow = [elsewhere];

    expect(await run()).toEqual({ written: 0, removed: 1 });
    expect([...store.copies.keys()]).toEqual([elsewhere.requestId]);
  });

  it('removes a request’s copy whose report the client can no longer read, consent being the source’s', async () => {
    const { store, run } = build();
    const request = aSharedRequest();
    store.seed(request, aSource());
    store.sharedNow = [request];

    expect(await run()).toEqual({ written: 0, removed: 1 });
    expect(store.copies.size).toBe(0);
  });

  it('replaces the copy when the client names another report, rather than keeping the first one’s figures', async () => {
    const { store, source, run } = build();
    store.seed(aSharedRequest(), aSource({ figures: [ENERGY] }));
    const renamed = aSharedRequest({ reportId: 'report-2' });
    store.sharedNow = [renamed];
    source.reports.set('report-2', { clientOrganizationId: COPY_CLIENT, source: aSource({ figures: [HEADCOUNT] }) });

    await run();
    expect(store.copies.get(renamed.requestId)).toMatchObject({ reportId: 'report-2', figures: [HEADCOUNT] });
  });

  it('writes the same copy when the job is delivered twice', async () => {
    const { store, source, run } = build();
    const request = aSharedRequest();
    store.sharedNow = [request];
    source.reports.set(request.reportId, { clientOrganizationId: COPY_CLIENT, source: aSource() });

    await run();
    const first = store.copies.get(request.requestId);
    await run();
    expect(store.copies.get(request.requestId)).toEqual(first);
  });

  it('reports no latency for a job that failed, the copy not being in step', async () => {
    const { store, source, metrics, run } = build();
    const request = aSharedRequest();
    store.sharedNow = [request];
    source.reports.set(request.reportId, { clientOrganizationId: COPY_CLIENT, source: aSource() });
    store.write = () => Promise.reject(new Error('the database went away'));

    await expect(run()).rejects.toThrow('the database went away');
    expect(metrics.copies).toEqual([]);
  });
});
