import type { JobContext } from '@api/infrastructure/queue/job-handler';
import { MONITOR_REQUEST_DEADLINE_SWEEP } from '../constants/monitor.constants';
import type { SweepRequestDeadlines } from '../use-cases/sweep-request-deadlines.use-case';
import { RequestDeadlineSweepHandler } from './request-deadline-sweep.handler';

describe('RequestDeadlineSweepHandler (task 251.1)', () => {
  it('sweeps as of the moment the slot opened, not the moment it runs', async () => {
    const asked: Date[] = [];
    const sweep = {
      execute: (command: { readonly asOf: Date }) => {
        asked.push(command.asOf);
        return Promise.resolve({ raised: 0, withdrawn: 0 });
      },
    } as unknown as SweepRequestDeadlines;
    const context = { jobName: MONITOR_REQUEST_DEADLINE_SWEEP, jobId: 'job-1' } as JobContext;
    // 07:00 in Chișinău on 8 December 2026, in microseconds, as the ticker's row carries it.
    await new RequestDeadlineSweepHandler(sweep).handle({ occurredAtMicros: 1796706000000123, day: '2026-12-08' }, context);
    expect(asked).toEqual([new Date('2026-12-08T05:00:00.000Z')]);
  });
});
