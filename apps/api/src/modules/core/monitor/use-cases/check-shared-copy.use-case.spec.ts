import {
  aSharedRequest,
  aSource,
  COPY_CLIENT,
  COPY_MONITOR,
  ENERGY,
  FakeCopyDirectory,
  FakeCopySource,
  FakeCopyStore,
  NestedWork,
  RecordingCopyMetrics,
} from '../testing/shared-copy.fakes';
import { CheckSharedCopy } from './check-shared-copy.use-case';

const NOW = new Date('2027-01-15T00:30:00.000Z');

describe('CheckSharedCopy (task 249.3; FR-229 behaviour 5; UC-234 step 5)', () => {
  const build = () => {
    const work = new NestedWork();
    const store = new FakeCopyStore(work);
    const source = new FakeCopySource(work);
    const directory = new FakeCopyDirectory(work);
    const metrics = new RecordingCopyMetrics();
    const check = new CheckSharedCopy(work, directory, store, source, metrics, () => NOW);
    return { work, store, source, directory, metrics, check };
  };

  /** One request shared, its report as the client holds it, and the copy as given. */
  const sharing = (setup: ReturnType<typeof build>, copied: Parameters<FakeCopyStore['seed']>[1] | null) => {
    const request = aSharedRequest();
    setup.store.sharedNow = [request];
    setup.source.reports.set(request.reportId, { clientOrganizationId: COPY_CLIENT, source: aSource() });
    if (copied !== null) setup.store.seed(request, copied);
    return request;
  };

  it('finds nothing where each copy is its source, and reports the zero (AC-5)', async () => {
    const setup = build();
    sharing(setup, aSource());
    expect(await setup.check.execute()).toEqual({ checked: 1, disagreeing: 0 });
    expect(setup.metrics.nights).toEqual([0]);
    expect(setup.work.units).toEqual([COPY_MONITOR, COPY_CLIENT]);
  });

  it('counts a seeded disagreement and reports it, leaving the copy as it found it (AC-5)', async () => {
    const setup = build();
    const request = sharing(setup, aSource({ figures: [{ ...ENERGY, value: '999' }] }));
    const before = setup.store.copies.get(request.requestId);

    expect(await setup.check.execute()).toEqual({ checked: 1, disagreeing: 1 });
    expect(setup.metrics.nights).toEqual([1]);
    expect(setup.store.copies.get(request.requestId)).toBe(before);
  });

  it('counts a shared report never copied, and a copy that outlived what was shared', async () => {
    const never = build();
    sharing(never, null);
    expect(await never.check.execute()).toEqual({ checked: 1, disagreeing: 1 });

    const outlived = build();
    outlived.store.seed(aSharedRequest(), aSource());
    expect(await outlived.check.execute()).toEqual({ checked: 1, disagreeing: 1 });
  });

  it('counts a copy of another report than the one named now', async () => {
    const setup = build();
    sharing(setup, null);
    setup.store.seed(aSharedRequest({ reportId: 'report-0' }), aSource());
    expect(await setup.check.execute()).toEqual({ checked: 1, disagreeing: 1 });
  });

  it('leaves out a copy behind a change made within the last minute — on its way, not in disagreement (NFR-111)', async () => {
    const setup = build();
    sharing(setup, aSource({ figures: [] }));
    setup.directory.changedAt.set('relationship-1', new Date(NOW.getTime() - 30_000));

    expect(await setup.check.execute()).toEqual({ checked: 1, disagreeing: 0 });
    expect(setup.directory.asked).toEqual([{ relationshipId: 'relationship-1', since: new Date(NOW.getTime() - 60_000) }]);
  });

  it('counts a copy behind a change older than a minute, which the worker has not followed', async () => {
    const setup = build();
    sharing(setup, aSource({ figures: [] }));
    setup.directory.changedAt.set('relationship-1', new Date(NOW.getTime() - 61_000));
    expect(await setup.check.execute()).toEqual({ checked: 1, disagreeing: 1 });
  });

  it('binds each monitor in turn and sums their findings', async () => {
    const setup = build();
    setup.directory.monitorIds = [COPY_MONITOR, COPY_MONITOR];
    sharing(setup, aSource({ figures: [] }));
    expect(await setup.check.execute()).toEqual({ checked: 2, disagreeing: 2 });
    expect(setup.metrics.nights).toEqual([2]);
  });
});
