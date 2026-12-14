import { REPORT_SCOPE } from '../models/report.model';
import type { DisclosureModuleSummary } from '../models/wizard-step.model';
import { resumeModuleOf } from './resume-module';

/**
 * Task 275.4: the module a report opens at, as the report lists name it — task 35.3's rule over the modules the scope
 * asks. `apps/web`'s `resumeModule` states the same rule for the screens holding the module list, under a spec of its own.
 */
const summary = (module: string, over: Partial<DisclosureModuleSummary> = {}): DisclosureModuleSummary => ({
  module,
  answered: 0,
  comprehensiveAnswered: 0,
  total: 3,
  lastAnsweredAt: null,
  applicable: true,
  applicabilityCause: null,
  omitted: false,
  ...over,
});

const opens = (summaries: readonly DisclosureModuleSummary[]) =>
  resumeModuleOf({ summaries, scope: REPORT_SCOPE.BASIC });

describe('resumeModuleOf', () => {
  it('opens where work last happened, whatever is incomplete before it', () => {
    expect(
      opens([
        summary('B1'),
        summary('B3', { answered: 1, lastAnsweredAt: 900 }),
        summary('B8', { answered: 3, lastAnsweredAt: 400 }),
      ]),
    ).toBe('B3');
  });

  it('gives a tie to the module earlier in the standard, since one flush dates every answer alike', () => {
    expect(
      opens([
        summary('B1'),
        summary('B3', { answered: 1, lastAnsweredAt: 500 }),
        summary('B7', { answered: 1, lastAnsweredAt: 500 }),
      ]),
    ).toBe('B3');
  });

  it('opens the first incomplete module where nothing was answered, past one that asks nothing', () => {
    expect(opens([summary('B6', { total: 0, applicable: false }), summary('B7')])).toBe('B7');
  });

  it('opens the first module where every one is complete and none is dated', () => {
    expect(opens([summary('B1', { answered: 3 }), summary('B2', { answered: 3 })])).toBe('B1');
  });

  it('never opens a Comprehensive module on a Basic report, though an answer there is the latest', () => {
    const summaries = [
      summary('B1', { answered: 1, lastAnsweredAt: 100 }),
      summary('C3', { answered: 1, lastAnsweredAt: 900 }),
    ];
    expect(opens(summaries)).toBe('B1');
    expect(resumeModuleOf({ summaries, scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE })).toBe('C3');
  });

  it('has none to open where the report asks no module', () => {
    expect(opens([])).toBeNull();
  });
});
