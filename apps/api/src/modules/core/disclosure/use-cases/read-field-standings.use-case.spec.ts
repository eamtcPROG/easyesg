import type { RegisteredTaxonomy } from '@api/contracts/taxonomy-registry.port';
import type { StandingRow } from '../domain/field-standing';
import { ReportNotFoundError, TaxonomyVersionUnavailableError } from '../errors/report.errors';
import { REPORT_SCOPE } from '../models/report.model';
import { aReport } from '../testing/report.fakes';
import { anElement } from '../testing/step-read.fakes';
import { ReadFieldStandings, type StepReader } from './read-field-standings.use-case';

const report = aReport();

const registered: RegisteredTaxonomy = {
  standard: 'VSME',
  version: report.taxonomyVersion,
  modules: ['B3', 'B8', 'C3'],
  elements: [
    anElement({ key: 'Scope1', modules: ['B3', 'C3'] }),
    anElement({ key: 'Turnover', modules: ['B8'] }),
    anElement({ key: 'Headcount', modules: ['B8'] }),
    anElement({ key: 'TransitionPlan', modules: ['C3'] }),
  ],
  enumerations: [],
};

const row = (elementKey: string, over: Partial<StandingRow> = {}): StandingRow => ({
  elementKey,
  dimensionKey: '',
  ordinal: 0,
  applicable: true,
  answeredIn: null,
  state: 'ok',
  valueNumeric: null,
  valueText: null,
  valueBoolean: null,
  valueDate: null,
  ...over,
});

/** A step read that answers each module's rows and counts how often it was asked. */
class FakeSteps implements StepReader {
  readonly asked: string[] = [];
  constructor(private readonly rows: Record<string, readonly StandingRow[]>) {}
  step(query: { readonly module: string }): Promise<{ readonly fields: readonly StandingRow[] }> {
    this.asked.push(query.module);
    return Promise.resolve({ fields: this.rows[query.module] ?? [] });
  }
}

const standingsOf = (input: {
  readonly steps: FakeSteps;
  readonly elementKeys: readonly string[];
  readonly found?: typeof report | null;
  readonly taxonomy?: RegisteredTaxonomy | null;
}) =>
  new ReadFieldStandings(
    { findReport: () => Promise.resolve(input.found === undefined ? report : input.found) },
    { taxonomy: () => (input.taxonomy === undefined ? registered : input.taxonomy) },
    input.steps,
  ).execute({ reportId: report.id, elementKeys: input.elementKeys, locale: 'ro' });

describe('ReadFieldStandings', () => {
  it('answers each field asked for on the step that presents it, in the order asked, reading a step once', async () => {
    const steps = new FakeSteps({
      B3: [row('Scope1', { valueNumeric: '12' })],
      B8: [row('Turnover'), row('Headcount', { ordinal: 1 })],
    });

    await expect(standingsOf({ steps, elementKeys: ['Headcount', 'Scope1', 'Turnover', 'Headcount'] })).resolves.toEqual([
      { elementKey: 'Headcount', module: 'B8', dimensionKey: '', ordinal: 1, answered: false },
      { elementKey: 'Scope1', module: 'B3', dimensionKey: '', ordinal: 0, answered: true },
      { elementKey: 'Turnover', module: 'B8', dimensionKey: '', ordinal: 0, answered: false },
    ]);
    expect(steps.asked).toEqual(['B8', 'B3']);
  });

  it('leaves out a field the version lacks, the scope does not ask, or the step does not draw', async () => {
    const steps = new FakeSteps({ B8: [row('Turnover', { applicable: false })] });

    await expect(standingsOf({ steps, elementKeys: ['Unknown', 'TransitionPlan', 'Turnover'] })).resolves.toEqual([]);
    expect(steps.asked).toEqual(['B8']);
  });

  it('reads a Comprehensive field on a report that asks the Comprehensive Module', async () => {
    const steps = new FakeSteps({ C3: [row('TransitionPlan', { valueText: 'Adopted 2025.' })] });
    const comprehensive = aReport({ scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE });

    await expect(standingsOf({ steps, elementKeys: ['TransitionPlan'], found: comprehensive })).resolves.toEqual([
      { elementKey: 'TransitionPlan', module: 'C3', dimensionKey: '', ordinal: 0, answered: true },
    ]);
  });

  it('refuses a report the caller cannot see, and one pinned to a version no longer registered', async () => {
    const steps = new FakeSteps({});

    await expect(standingsOf({ steps, elementKeys: ['Turnover'], found: null })).rejects.toBeInstanceOf(
      ReportNotFoundError,
    );
    await expect(standingsOf({ steps, elementKeys: ['Turnover'], taxonomy: null })).rejects.toBeInstanceOf(
      TaxonomyVersionUnavailableError,
    );
  });
});
