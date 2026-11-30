import type { WordedAdoptionMetrics } from '../models/worded-adoption-metrics.model';
import { csvRows } from './metrics-csv-rows';

const reliable = { contributing: 12, lowConfidence: false };
const low = { contributing: 3, lowConfidence: true };
const METRICS: WordedAdoptionMetrics = {
  period: { from: '2026-09-02', to: '2026-11-30' },
  segment: { plan: null, locale: 'ru', legalForm: null },
  segmentLabels: { plan: null, locale: 'Russian', legalForm: null },
  options: { plans: [], locales: [], legalForms: [] },
  completingOrganizations: { value: 12, ...reliable },
  exportsByFormat: { pdf: 30, xlsx: 10, ...reliable },
  averageCompletionMs: { value: 5_400_000, ...low },
  exportUsageRate: { value: 0.25, ...reliable },
  funnel: [
    { step: 'B1', reached: 20, completed: 18, stalled: 2, medianMs: 1_800_000, supportTickets: 3, ...reliable },
    { step: 'review', reached: 12, completed: 11, stalled: 1, medianMs: null, supportTickets: null, ...low },
  ],
  ruleFirings: [{ ruleKey: 'b8-headcount', name: 'Headcount — a sum that disagrees', firings: 42, ...low }],
};
// Words as their keys, so the spec reads what each cell asked for.
const say = (key: string, params?: Record<string, unknown>) => (params === undefined ? key : `${key}(${Object.values(params).join(',')})`);

describe('csvRows (task 69; 182/56)', () => {
  const rows = csvRows(METRICS, say);
  const FILTERS = ['2026-09-02', '2026-11-30', 'segment.all', 'Russian', 'segment.all'];

  it('opens on the worded columns, then carries the period and segment on every row', () => {
    expect(rows[0]).toEqual([
      'csv.columns.from', 'csv.columns.to', 'csv.columns.plan', 'csv.columns.locale', 'csv.columns.legalForm', 'csv.columns.metric',
      'csv.columns.breakdown', 'csv.columns.value', 'csv.columns.unit', 'csv.columns.contributing', 'csv.columns.confidence',
    ]);
    expect(rows.slice(1).every((row) => FILTERS.every((value, index) => row[index] === value))).toBe(true);
  });

  it('writes a time in hours, a rate as a percent and each format and confidence by its words', () => {
    const tail = rows.slice(1, 6).map((row) => row.slice(5));
    expect(tail).toEqual([
      ['csv.metrics.completing_organizations', '', 12, 'csv.units.organizations', 12, 'csv.confidence.reliable'],
      ['csv.metrics.exports_by_format', 'csv.formats.pdf', 30, 'csv.units.exports', 12, 'csv.confidence.reliable'],
      ['csv.metrics.exports_by_format', 'csv.formats.xlsx', 10, 'csv.units.exports', 12, 'csv.confidence.reliable'],
      ['csv.metrics.average_completion_time', '', 1.5, 'csv.units.hours', 3, 'csv.confidence.low'],
      ['csv.metrics.export_usage_rate', '', 25, 'csv.units.percent', 12, 'csv.confidence.reliable'],
    ]);
  });

  it('writes each funnel step’s five measures, the review step without tickets, then each rule by its name', () => {
    const funnel = rows.filter((row) => row[5] === 'csv.metrics.module_funnel').map((row) => [row[6], row[7]]);
    expect(funnel).toEqual([
      ['csv.funnelMeasure(B1,csv.measures.reached)', 20],
      ['csv.funnelMeasure(B1,csv.measures.completed)', 18],
      ['csv.funnelMeasure(B1,csv.measures.stalled)', 2],
      ['csv.funnelMeasure(B1,csv.measures.median)', 0.5],
      ['csv.funnelMeasure(B1,csv.measures.tickets)', 3],
      ['csv.funnelMeasure(csv.review,csv.measures.reached)', 12],
      ['csv.funnelMeasure(csv.review,csv.measures.completed)', 11],
      ['csv.funnelMeasure(csv.review,csv.measures.stalled)', 1],
      ['csv.funnelMeasure(csv.review,csv.measures.median)', null],
    ]);
    expect(rows.at(-1)?.slice(5)).toEqual([
      'csv.metrics.rule_firings', 'Headcount — a sum that disagrees', 42, 'csv.units.findings', 3, 'csv.confidence.low',
    ]);
  });
});
