import type { MeteredReportAction, MeteringStream } from '@api/contracts/metering.port';
import { MeterFirstValueSaved } from './meter-first-value-saved.use-case';

describe('MeterFirstValueSaved', () => {
  it('records the first value saved, keyed by the report, with the member who wrote', async () => {
    const recorded: MeteredReportAction[] = [];
    const metering: MeteringStream = { record: (event) => Promise.resolve(void recorded.push(event)) };

    await new MeterFirstValueSaved(metering).execute({ reportId: 'report-1', actorId: 'member-1' });

    expect(recorded).toEqual([
      { action: 'report.first_value_saved', subjectId: 'report-1', reportId: 'report-1', actorId: 'member-1' },
    ]);
  });
});
