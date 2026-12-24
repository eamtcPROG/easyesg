import type { ApplicabilityReachQuestion } from '../interfaces/applicability-reach.interface';
import { APPLICABILITY_CONDITION, type ApplicabilityRule } from '../models/applicability.model';
import { CountApplicabilityReach } from './count-applicability-reach.use-case';
import { FindObligedReports } from './find-obliged-reports';

/**
 * A threshold change's reach counted (task 296): over the notice's own finding, one organization bound at a time, and
 * an unreadable side left unanswered rather than counted as nobody.
 */
const ruleAt = (threshold: string): ApplicabilityRule => ({
  elements: ['EmployeeTurnoverRate'],
  condition: { kind: APPLICABILITY_CONDITION.NUMERIC_AT_LEAST, elementKey: 'NumberOfEmployees', threshold },
});
const QUESTION: ApplicabilityReachQuestion = { standard: 'vsme', leavingRevision: 3, proposed: { rules: [ruleAt('20')] } };

function build(input: { readonly question?: ApplicabilityReachQuestion | null; readonly before?: readonly ApplicabilityRule[] | null; readonly moved?: readonly string[] }) {
  const answered: unknown[] = [];
  const bound: string[] = [];
  const judged: unknown[] = [];
  const obliged = new FindObligedReports(
    {
      openReports: () =>
        Promise.resolve([
          { organizationId: 'alpha', reportIds: ['a-1', 'a-2'] },
          { organizationId: 'beta', reportIds: ['b-1'] },
          { organizationId: 'gamma', reportIds: ['c-1'] },
        ]),
    },
    {
      judgedDifferently: (query) => {
        judged.push({ before: query.before, after: query.after });
        return Promise.resolve(query.reportIds.filter((id) => (input.moved ?? []).includes(id)));
      },
    },
    {
      inOrganization: ({ organizationId }, work) => {
        bound.push(organizationId);
        return work();
      },
    },
  );
  const count = new CountApplicabilityReach(
    {
      question: () => Promise.resolve(input.question === undefined ? QUESTION : input.question),
      answer: (answer) => {
        answered.push(answer);
        return Promise.resolve();
      },
    },
    { rulesAt: () => Promise.resolve(input.before === undefined ? [ruleAt('50')] : input.before) },
    obliged,
  );
  return { count, answered, bound, judged };
}

describe('counting a threshold change’s reach', () => {
  it('writes the organizations with an obliged report and those reports, the rest left out', async () => {
    const { count, answered, bound, judged } = build({ moved: ['a-1', 'a-2', 'c-1'] });
    await count.execute({ countId: 'count-1' });
    expect(answered).toEqual([{ id: 'count-1', organizations: 2, reports: 3 }]);
    expect(bound).toEqual(['alpha', 'beta', 'gamma']);
    expect(judged[0]).toEqual({ before: [ruleAt('50')], after: [ruleAt('20')] });
  });

  it('writes nobody where the change obliges nobody, which is an answer', async () => {
    const { count, answered } = build({});
    await count.execute({ countId: 'count-1' });
    expect(answered).toEqual([{ id: 'count-1', organizations: 0, reports: 0 }]);
  });

  it('leaves a question removed meanwhile, and reads no report for it', async () => {
    const { count, answered, bound } = build({ question: null });
    await count.execute({ countId: 'count-1' });
    expect(answered).toEqual([]);
    expect(bound).toEqual([]);
  });

  it.each([
    ['the rules in force', { before: null }],
    ['the rules proposed', { question: { ...QUESTION, proposed: { rules: 'none' } } }],
  ])('throws where %s cannot be read, and answers nothing', async (_side, over) => {
    const { count, answered } = build(over);
    await expect(count.execute({ countId: 'count-1' })).rejects.toThrow(/cannot be read/u);
    expect(answered).toEqual([]);
  });
});
