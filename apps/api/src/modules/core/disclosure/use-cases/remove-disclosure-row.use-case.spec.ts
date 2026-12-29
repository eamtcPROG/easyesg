import type { TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { TAXONOMY_STANDARD } from '@api/modules/platform/taxonomy/constants/taxonomy.constants';
import type { EntityDefaults } from '../domain/entity-defaults';
import { ReportNotFoundError, SiteHasLinesError, UnknownDisclosureDimensionError } from '../errors/report.errors';
import type { DerivationRecalculator } from '../interfaces/derivation.interface';
import type { DisclosureValue, DisclosureValueWrite } from '../models/disclosure-value.model';
import { aReport, FakeReportStore } from '../testing/report.fakes';
import { anAxis, aStoredValue, anElement } from '../testing/step-read.fakes';
import { RemoveDisclosureRow } from './remove-disclosure-row.use-case';

/** Task 313: one row taken out of a list the reporter adds to. */
const REPORT_ID = '00000000-0000-0000-0000-0000000000f1';
const SITES = 'IdentifierOfSiteTypedAxis';
const WASTE = 'TypeOfWasteAxis';
const SCOPES = 'ReportingScopesAxis';
const site = (over: Partial<DisclosureValue>): DisclosureValue =>
  aStoredValue({ reportId: REPORT_ID, elementKey: 'AddressOfSite', ordinal: 1, valueText: 'str. Morii 3', ...over });

function build(input: { stored?: DisclosureValue[]; withLines?: number[]; given?: EntityDefaults } = {}) {
  const writes: DisclosureValueWrite[] = [];
  const recomputes: Parameters<DerivationRecalculator['recompute']>[0][] = [];
  const registered = {
    standard: TAXONOMY_STANDARD.VSME,
    version: '2026-05-01',
    modules: ['B1', 'B5', 'B7'],
    enumerations: [],
    elements: [
      anElement({ key: 'AddressOfSite', axes: [SITES] }),
      anElement({ key: 'AreaOfSite', axes: [SITES] }),
      anElement({ key: 'WasteRecycled', axes: [WASTE] }),
      anElement({ key: 'GrossScope1', axes: [SCOPES] }),
    ],
  };
  const taxonomy = {
    taxonomy: () => registered,
    axis: ({ key }: { key: string }) => (key === SITES ? anAxis({ key, typed: true }) : anAxis({ key })),
  } as unknown as TaxonomyRegistry;
  const remove = new RemoveDisclosureRow(
    new FakeReportStore([], [aReport({ id: REPORT_ID })]),
    {
      forReport: () => Promise.resolve(input.stored ?? []),
      writeMany: (values) => {
        writes.push(...values);
        return Promise.resolve({ stored: values.map((value) => aStoredValue({ ...value.key, ...value.contents })), computed: [] });
      },
    },
    taxonomy,
    { all: () => new Map(), forElement: () => null },
    {
      recompute: (command) => {
        recomputes.push(command);
        return Promise.resolve([]);
      },
    },
    { classificationAxes: () => new Set([WASTE]) },
    { recordDefaults: () => Promise.resolve(input.given ?? new Map()) },
    { sitesWithLines: () => Promise.resolve(input.withLines ?? []) },
  );
  return { remove, writes, recomputes };
}

describe('RemoveDisclosureRow', () => {
  it('empties the row and answers what it stored, working out again what was read from it', async () => {
    const { remove, writes, recomputes } = build({ stored: [site({}), site({ elementKey: 'AreaOfSite', valueText: null, valueNumeric: '4' })] });

    const outcome = await remove.execute({ reportId: REPORT_ID, row: { axis: SITES, ordinal: 1 } });

    expect(writes.map((write) => [write.key.elementKey, write.key.ordinal, write.contents.valueText, write.contents.valueNumeric])).toEqual([
      ['AddressOfSite', 1, null, null],
      ['AreaOfSite', 1, null, null],
    ]);
    expect(outcome.stored).toHaveLength(2);
    expect(recomputes[0]?.touched).toEqual(new Set(['AddressOfSite', 'AreaOfSite']));
  });

  it('works out the figures of a kind of waste again at that kind alone', async () => {
    const stored = [aStoredValue({ elementKey: 'WasteRecycled', dimensionKey: 'PaperMember', valueNumeric: '3' })];
    const { remove, recomputes } = build({ stored });

    await remove.execute({ reportId: REPORT_ID, row: { axis: WASTE, member: 'PaperMember' } });

    expect(recomputes[0]?.members).toEqual(new Set(['PaperMember']));
  });

  it('answers a row already gone with nothing stored, so a request sent twice succeeds twice', async () => {
    const { remove, writes, recomputes } = build();

    await expect(remove.execute({ reportId: REPORT_ID, row: { axis: SITES, ordinal: 1 } })).resolves.toEqual({ stored: [], recomputed: [] });
    expect([...writes, ...recomputes]).toEqual([]);
  });

  it('refuses a site its invoice lines still belong to, changing nothing', async () => {
    const { remove, writes } = build({ stored: [site({})], withLines: [1] });

    await expect(remove.execute({ reportId: REPORT_ID, row: { axis: SITES, ordinal: 1 } })).rejects.toBeInstanceOf(SiteHasLinesError);
    expect(writes).toEqual([]);
  });

  it('asks about invoice lines only of a site', async () => {
    const stored = [aStoredValue({ elementKey: 'WasteRecycled', dimensionKey: 'PaperMember', valueNumeric: '3' })];
    const { remove } = build({ stored, withLines: [0] });

    await expect(remove.execute({ reportId: REPORT_ID, row: { axis: WASTE, member: 'PaperMember' } })).resolves.toMatchObject({});
  });

  it.each([
    ['an axis the version does not carry', { axis: 'NoSuchAxis', ordinal: 0 }],
    ['a list whose rows are fixed by the standard', { axis: SCOPES, member: 'BaseYearMember' }],
    ['a member of a list whose rows are numbered', { axis: SITES, member: 'PaperMember' }],
    ['a number in a list chosen by member', { axis: WASTE, ordinal: 0 }],
  ])('refuses %s', async (_, row) => {
    await expect(build().remove.execute({ reportId: REPORT_ID, row })).rejects.toBeInstanceOf(UnknownDisclosureDimensionError);
  });

  it('answers an unknown report as not found', async () => {
    await expect(build().remove.execute({ reportId: 'elsewhere', row: { axis: SITES, ordinal: 0 } })).rejects.toBeInstanceOf(ReportNotFoundError);
  });
});
