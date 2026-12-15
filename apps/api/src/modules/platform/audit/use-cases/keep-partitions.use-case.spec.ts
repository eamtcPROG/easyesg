import type { PartitionMetrics } from '../interfaces/partition-metrics.interface';
import type { PartitionUpkeepStore } from '../interfaces/partition-upkeep-store.interface';
import type { StoreUpkeep } from '../models/partition-upkeep.model';
import { KeepPartitions } from './keep-partitions.use-case';

/** The night's order and its reports (task 262): made, counted, then cut. */
describe('KeepPartitions (task 262)', () => {
  const STORES: readonly StoreUpkeep[] = [
    { store: 'audit.system_audit_log', made: 1, refused: 0, defaultRows: 0 },
    { store: 'audit.metering_event', made: 0, refused: 1, defaultRows: 3 },
  ];

  const build = (dropExpired: () => Promise<readonly string[]>) => {
    const calls: string[] = [];
    const store: PartitionUpkeepStore = {
      makeAhead: () => {
        calls.push('make');
        return Promise.resolve(STORES);
      },
      dropExpired: () => {
        calls.push('cut');
        return dropExpired();
      },
    };
    const counted: { store: string; defaultRows: number }[] = [];
    const metrics: PartitionMetrics = {
      counted: (input) => {
        calls.push(`count ${input.store}`);
        counted.push(input);
      },
    };
    return { useCase: new KeepPartitions(store, metrics), calls, counted };
  };

  it('makes, counts every store’s default — zero included — and then cuts, answering what each did', async () => {
    const { useCase, calls, counted } = build(() => Promise.resolve(['audit.metering_event_2024_11']));

    await expect(useCase.execute()).resolves.toEqual({ stores: STORES, cut: ['audit.metering_event_2024_11'] });
    expect(calls).toEqual(['make', 'count audit.system_audit_log', 'count audit.metering_event', 'cut']);
    expect(counted).toEqual([
      { store: 'audit.system_audit_log', defaultRows: 0 },
      { store: 'audit.metering_event', defaultRows: 3 },
    ]);
  });

  it('has made and reported before a cut that fails, and fails with it so the queue retries the night', async () => {
    const { useCase, calls } = build(() => Promise.reject(new Error('canceling statement due to lock timeout')));

    await expect(useCase.execute()).rejects.toThrow(/lock timeout/);
    expect(calls).toEqual(['make', 'count audit.system_audit_log', 'count audit.metering_event', 'cut']);
  });
});
