import type { MeteredReportAction, MeteringStream } from '@api/contracts/metering.port';
import { MeterSavedAnswers } from './meter-saved-answers.use-case';

const recording = () => {
  const recorded: MeteredReportAction[] = [];
  const metering: MeteringStream = {
    record: (event) => Promise.resolve(void recorded.push(event)),
    recordForOrganization: () => Promise.reject(new Error('A wizard write names its report')),
  };
  return { recorded, metering };
};

describe('MeterSavedAnswers', () => {
  it('records the first value saved, keyed by the report, then each module reached, keyed by report and module', async () => {
    const { recorded, metering } = recording();

    await new MeterSavedAnswers(metering).execute({ reportId: 'report-1', actorId: 'member-1', modules: ['B1', 'B3'] });

    expect(recorded).toEqual([
      { action: 'report.first_value_saved', subjectId: 'report-1', reportId: 'report-1', actorId: 'member-1' },
      { action: 'report.module_reached', subjectId: 'report-1/B1', reportId: 'report-1', actorId: 'member-1', moduleKey: 'B1' },
      { action: 'report.module_reached', subjectId: 'report-1/B3', reportId: 'report-1', actorId: 'member-1', moduleKey: 'B3' },
    ]);
  });
});
