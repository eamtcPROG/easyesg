import type { Finding } from '@easyesg/validation';
import { findingsInScope } from './findings-in-scope';

const on = (elementKey: string, related: string[] = [], ordinal = 0): Finding => ({
  rule: `rule-${elementKey}`,
  verdict: 'missing',
  field: { elementKey, dimensionKey: '', ordinal },
  related: related.map((key) => ({ elementKey: key, dimensionKey: '', ordinal: 0 })),
  message: 'validation.required',
  params: {},
});

/** 182/26 (task 41.2; FR-43 AC-8): a finding whose field has left the report's scope since the run is not shown. */
describe('findingsInScope', () => {
  const scope = new Map<string, readonly string[]>([['Turnover', ['B1']], ['CityOfSite', ['B1']]]);
  // The second and third sites stand; the first was removed (task 313).
  const rows = { ordinals: new Map([['CityOfSite', [1, 2]]]), members: new Map<string, readonly string[]>() };

  it('keeps a finding whose field is in scope, and drops one whose field has left it', () => {
    expect(findingsInScope({ findings: [on('Turnover'), on('Assets')], scope, rows })).toEqual([on('Turnover')]);
  });

  it('judges by the field it sits on, not the fields it relates to', () => {
    expect(findingsInScope({ findings: [on('Turnover', ['Assets'])], scope, rows })).toEqual([on('Turnover', ['Assets'])]);
  });

  // Nothing on the step answers it any more, so it would list a field nobody can reach until the next check.
  it('drops a finding on a row removed since the run, and keeps those on the rows that stand', () => {
    const findings = [on('CityOfSite', [], 0), on('CityOfSite', [], 2)];
    expect(findingsInScope({ findings, scope, rows })).toEqual([on('CityOfSite', [], 2)]);
  });
});
