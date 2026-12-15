import { VERDICT, type Finding } from '@easyesg/validation';
import type { RollUp } from '../models/roll-up.model';
import { runEvents } from './run-events';

const AT = new Date('2026-11-30T10:00:00Z');
const finding = (rule: string): Finding => ({
  rule,
  verdict: VERDICT.MISSING_VALUE,
  field: { elementKey: 'Turnover', dimensionKey: '', ordinal: 0 },
  related: [],
  message: `validation.${rule}`,
  params: {},
});
const moduleOf = (key: string, counts: { resolved: number; reasoned: number; outstanding: number }) => ({
  module: key,
  ...counts,
  outstandingFields: [],
});
const ROLL_UP: RollUp = {
  report: { resolved: 10, reasoned: 0, outstanding: 2 },
  modules: [
    moduleOf('B1', { resolved: 5, reasoned: 0, outstanding: 0 }),
    moduleOf('B2', { resolved: 3, reasoned: 0, outstanding: 2 }),
    moduleOf('B3', { resolved: 0, reasoned: 0, outstanding: 0 }),
  ],
};

describe('runEvents (task 62.5)', () => {
  it('records each module read complete — answered, nothing outstanding — and no other', () => {
    const events = runEvents({ reportId: 'r', rollUp: ROLL_UP, findings: [], evaluatedBy: null, evaluatedAt: AT });
    expect(events).toEqual([
      { action: 'report.module_completed', subjectId: 'r/B1', reportId: 'r', actorId: null, moduleKey: 'B1' },
    ]);
  });

  it('records the report ready to file when the run reads it complete', () => {
    const ready: RollUp = { ...ROLL_UP, report: { resolved: 10, reasoned: 1, outstanding: 0 } };
    const actions = runEvents({ reportId: 'r', rollUp: ready, findings: [], evaluatedBy: null, evaluatedAt: AT }).map(
      (event) => event.action,
    );
    expect(actions).toEqual(['report.module_completed', 'report.ready_to_file']);
  });

  it('records each rule that fired with its findings as the quantity, keyed by the run, when a person asked', () => {
    const findings = [finding('b8-headcount'), finding('b3-scope-2'), finding('b8-headcount')];
    const fired = runEvents({ reportId: 'r', rollUp: ROLL_UP, findings, evaluatedBy: 'member-1', evaluatedAt: AT }).filter(
      (event) => event.action === 'validation.rule_fired',
    );
    expect(fired).toEqual([
      {
        action: 'validation.rule_fired',
        subjectId: `r/${AT.getTime()}/b8-headcount`,
        reportId: 'r',
        actorId: 'member-1',
        ruleKey: 'b8-headcount',
        quantity: 2,
      },
      {
        action: 'validation.rule_fired',
        subjectId: `r/${AT.getTime()}/b3-scope-2`,
        reportId: 'r',
        actorId: 'member-1',
        ruleKey: 'b3-scope-2',
        quantity: 1,
      },
    ]);
  });

  it('records no firing for a run nobody asked for — the worker’s sweep', () => {
    const events = runEvents({
      reportId: 'r',
      rollUp: ROLL_UP,
      findings: [finding('b8-headcount')],
      evaluatedBy: null,
      evaluatedAt: AT,
    });
    expect(events.some((event) => event.action === 'validation.rule_fired')).toBe(false);
  });
});
