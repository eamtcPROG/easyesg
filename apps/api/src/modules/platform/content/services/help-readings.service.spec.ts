import { Logger } from '@nestjs/common';
import type { GatheredReading } from '../domain/reading-gathering';
import { HelpReadings } from './help-readings.service';

describe('HelpReadings (task 230)', () => {
  it('counts on the day it is in Chișinău, not in UTC', async () => {
    const recorded: GatheredReading[] = [];
    // 22:30 UTC on 1 December is half past midnight on the 2nd in Chișinău.
    const readings = new HelpReadings(
      {
        record: ({ gathered }) => {
          recorded.push(...gathered);
          return Promise.resolve();
        },
        countedSince: () => Promise.resolve([]),
      },
      () => new Date('2026-12-01T22:30:00Z'),
    );
    readings.count({ key: 'locking' });
    await readings.write();
    expect(recorded).toEqual([{ key: 'locking', day: '2026-12-02', readings: 1 }]);
  });

  it('drops what a failed write held, and logs it rather than throwing', async () => {
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const recorded: GatheredReading[] = [];
    let failing = true;
    const readings = new HelpReadings(
      {
        record: ({ gathered }) => {
          if (failing) return Promise.reject(new Error('connection lost'));
          recorded.push(...gathered);
          return Promise.resolve();
        },
        countedSince: () => Promise.resolve([]),
      },
      () => new Date('2026-12-01T10:00:00Z'),
    );
    readings.count({ key: 'locking' });
    await expect(readings.write()).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('1 article-day(s)'), expect.any(Error));

    failing = false;
    readings.count({ key: 'roles' });
    await readings.write();
    expect(recorded).toEqual([{ key: 'roles', day: '2026-12-01', readings: 1 }]);
    logged.mockRestore();
  });
});
