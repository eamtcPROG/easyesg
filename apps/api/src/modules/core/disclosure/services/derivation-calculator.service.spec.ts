import type { DerivationInputStore } from '../interfaces/derivation-input-store.interface';
import type { Derivations } from '../interfaces/derivation.interface';
import type { DisclosureValueStore } from '../interfaces/disclosure-value-store.interface';
import { DERIVATION_FORMULA, OPERAND_SOURCE, type Derivation } from '../models/derivation.model';
import type { DisclosureValue, DisclosureValueKey } from '../models/disclosure-value.model';
import type { TargetAxis } from '../models/target-axis';
import { aStoredValue } from '../testing/step-read.fakes';
import { DerivationCalculator } from './derivation-calculator.service';

/**
 * A derivation worked out at a target axis' years as well as the reporting year (task 79.3; §12.5.6's task-79.3 row) —
 * B3's location-based Scope 1 and Scope 2 total, which C3 asks at its base and target years.
 */
describe('DerivationCalculator along a target axis (task 79.3)', () => {
  const SCOPES: TargetAxis = {
    key: 'ReportingScopesAxis',
    module: 'C3',
    base: 'BaselineYearMember',
    target: 'TargetYearMember',
  };
  const total = (along: string | null): Derivation => ({
    element: 'TotalGrossLocationBasedScope1AndScope2GHGEmissions',
    formula: DERIVATION_FORMULA.SUM,
    operands: {
      scope1: { from: OPERAND_SOURCE.DISCLOSURE, key: 'GrossScope1GreenhouseGasEmissions', fallback: null, member: null },
      scope2: { from: OPERAND_SOURCE.DISCLOSURE, key: 'GrossLocationBasedScope2GreenhouseGasEmissions', fallback: null, member: null },
    },
    along,
    member: null,
  });
  const figure = (elementKey: string, dimensionKey: string, valueNumeric: string) =>
    aStoredValue({ elementKey, dimensionKey, valueNumeric });

  const run = async (input: {
    readonly derivation: Derivation;
    readonly targets: ReadonlyMap<string, TargetAxis>;
    readonly stored: readonly DisclosureValue[];
  }) => {
    const written: { key: DisclosureValueKey; valueNumeric: string | null }[] = [];
    const calculator = new DerivationCalculator(
      { all: () => new Map([[input.derivation.element, input.derivation]]) } as unknown as Derivations,
      {
        forReport: () => Promise.resolve([...input.stored]),
        writeDerived: (value: { key: DisclosureValueKey; valueNumeric: string | null }) => {
          written.push(value);
          return Promise.resolve();
        },
      } as unknown as DisclosureValueStore,
      { forReport: () => Promise.resolve([]) } as unknown as DerivationInputStore,
      { targetAxes: () => input.targets, classificationAxes: () => new Set() },
    );
    await calculator.recompute({
      reportId: 'report',
      standard: 'vsme',
      touched: new Set(['GrossScope1GreenhouseGasEmissions']),
    });
    return written.map(({ key, valueNumeric }) => ({ dimensionKey: key.dimensionKey, valueNumeric }));
  };

  const stored = [
    figure('GrossScope1GreenhouseGasEmissions', '', '38.7'),
    figure('GrossLocationBasedScope2GreenhouseGasEmissions', '', '12'),
    figure('GrossScope1GreenhouseGasEmissions', 'BaselineYearMember', '41.8'),
    figure('GrossLocationBasedScope2GreenhouseGasEmissions', 'BaselineYearMember', '14.2'),
    // The target year's Scope 2 is not stated yet, so its total is no total.
    figure('GrossScope1GreenhouseGasEmissions', 'TargetYearMember', '31.4'),
  ];

  it('works the total out at the reporting year, the base year and the target year, each from its own year’s parts', async () => {
    expect(await run({ derivation: total(SCOPES.key), targets: new Map([[SCOPES.key, SCOPES]]), stored })).toEqual([
      { dimensionKey: '', valueNumeric: '50.7' },
      { dimensionKey: 'BaselineYearMember', valueNumeric: '56' },
      { dimensionKey: 'TargetYearMember', valueNumeric: null },
    ]);
  });

  it('works out the reporting year alone where the derivation names no axis, or names one nothing registers', async () => {
    const reportingYearOnly = [{ dimensionKey: '', valueNumeric: '50.7' }];
    expect(await run({ derivation: total(null), targets: new Map([[SCOPES.key, SCOPES]]), stored })).toEqual(
      reportingYearOnly,
    );
    expect(await run({ derivation: total(SCOPES.key), targets: new Map(), stored })).toEqual(reportingYearOnly);
  });
});

/**
 * A derivation whose answer is a yes or a no (task 79.8; §12.5.6's task-79.8 row) — C8's exclusion from EU Paris-aligned
 * benchmarks, worked out from four yes/no inputs and written to the yes/no column, never the figure's.
 */
describe('DerivationCalculator for a yes/no derivation (task 79.8)', () => {
  const EXCLUSION = 'UndertakingsAreExcludedFromAnyEuReferenceBenchmarksThatAreAlignedWithTheParisAgreement';
  const thresholds = ['Coal', 'Oil', 'Gas', 'Electricity'];
  const exclusion: Derivation = {
    element: EXCLUSION,
    formula: DERIVATION_FORMULA.ANY_AFFIRMED,
    operands: Object.fromEntries(
      thresholds.map((name) => [name, { from: OPERAND_SOURCE.INPUT, key: `Threshold${name}`, fallback: null, member: null }]),
    ),
    along: null,
    member: null,
  };

  const run = async (answers: Readonly<Record<string, string>>) => {
    const written: { valueNumeric: string | null; valueBoolean: boolean | null }[] = [];
    const calculator = new DerivationCalculator(
      { all: () => new Map([[EXCLUSION, exclusion]]) } as unknown as Derivations,
      {
        forReport: () => Promise.resolve([]),
        writeDerived: (value: { valueNumeric: string | null; valueBoolean: boolean | null }) => {
          written.push({ valueNumeric: value.valueNumeric, valueBoolean: value.valueBoolean });
          return Promise.resolve();
        },
      } as unknown as DisclosureValueStore,
      {
        forReport: () =>
          Promise.resolve(Object.entries(answers).map(([name, valueNumeric]) => ({ inputKey: `Threshold${name}`, valueNumeric }))),
      } as unknown as DerivationInputStore,
      { targetAxes: () => new Map(), classificationAxes: () => new Set() },
    );
    await calculator.recompute({ reportId: 'report', standard: 'vsme', touched: new Set(['ThresholdOil']) });
    return written;
  };

  it('writes yes to the yes/no column, and clears the figure’s', async () => {
    expect(await run({ Coal: '0', Oil: '1' })).toEqual([{ valueNumeric: null, valueBoolean: true }]);
  });

  it('writes no once all four are no, and nothing while one is unanswered', async () => {
    expect(await run({ Coal: '0', Oil: '0', Gas: '0', Electricity: '0' })).toEqual([{ valueNumeric: null, valueBoolean: false }]);
    expect(await run({ Coal: '0', Oil: '0', Gas: '0' })).toEqual([{ valueNumeric: null, valueBoolean: null }]);
  });
});

/**
 * The recompute answers each figure it wrote (task 254; §12.5.6's task-254 row (5)), so a write that moved a computed
 * figure hands it back to the screen that caused it — the figure shown at once rather than on the step's next read.
 */
describe('DerivationCalculator’s answer (task 254)', () => {
  const coverage: Derivation = {
    element: 'PercentageOfEmployeesCoveredByCollectiveBargainingAgreements',
    formula: DERIVATION_FORMULA.SHARE_OF_HEADCOUNT,
    operands: {
      part: { from: OPERAND_SOURCE.INPUT, key: 'NumberOfEmployeesCoveredByCollectiveBargainingAgreements', fallback: null, member: null },
      whole: { from: OPERAND_SOURCE.DISCLOSURE, key: 'NumberOfEmployees', fallback: null, member: null },
    },
    along: null,
    member: null,
  };
  const calculator = (touchedStore: { readonly written: unknown[] }) =>
    new DerivationCalculator(
      { all: () => new Map([[coverage.element, coverage]]) } as unknown as Derivations,
      {
        forReport: () => Promise.resolve([aStoredValue({ elementKey: 'NumberOfEmployees', valueNumeric: '40' })]),
        writeDerived: (value: { key: DisclosureValueKey; valueNumeric: string | null }) => {
          const row = aStoredValue({ elementKey: value.key.elementKey, valueNumeric: value.valueNumeric });
          touchedStore.written.push(row);
          return Promise.resolve(row);
        },
      } as unknown as DisclosureValueStore,
      {
        forReport: () =>
          Promise.resolve([{ inputKey: 'NumberOfEmployeesCoveredByCollectiveBargainingAgreements', valueNumeric: '10' }]),
      } as unknown as DerivationInputStore,
      { targetAxes: () => new Map(), classificationAxes: () => new Set() },
    );

  it('answers the rows it wrote, as the store returned them', async () => {
    const store = { written: [] as unknown[] };
    const answered = await calculator(store).recompute({
      reportId: 'report',
      standard: 'vsme',
      touched: new Set(['NumberOfEmployeesCoveredByCollectiveBargainingAgreements']),
    });
    expect(answered).toEqual(store.written);
    expect(answered.map((value) => [value.elementKey, value.valueNumeric])).toEqual([[coverage.element, '0.25']]);
  });

  it('answers nothing where the write moved no figure’s operand', async () => {
    const store = { written: [] as unknown[] };
    expect(
      await calculator(store).recompute({ reportId: 'report', standard: 'vsme', touched: new Set(['Turnover']) }),
    ).toEqual([]);
  });
});

/**
 * A total of its own parts (task 290; §12.5.6's task-290 row (1)): B3's energy groups, whose parts are the element's
 * other members, and B7's kinds of waste, whose parts are two elements at the same kind.
 */
describe('DerivationCalculator over what is entered (task 290)', () => {
  const FUELS = 'EnergyConsumptionFromFuels';
  const TOTAL = 'TotalRenewableAndNonRenewableEnergyMember';
  const part = (key: string, member: string | null) => ({ from: OPERAND_SOURCE.DISCLOSURE, key, fallback: null, member });
  const energy: Derivation = {
    element: FUELS,
    formula: DERIVATION_FORMULA.SUM_OF_ENTERED,
    operands: { renewable: part(FUELS, 'RenewableEnergyMember'), nonRenewable: part(FUELS, 'NonRenewableEnergyMember') },
    along: null,
    member: TOTAL,
  };
  const waste: Derivation = {
    element: 'TotalWasteMass',
    formula: DERIVATION_FORMULA.SUM_OF_ENTERED,
    operands: { diverted: part('DivertedMass', null), disposed: part('DisposedMass', null) },
    along: 'TypeOfWasteAxis',
    member: null,
  };

  const run = async (input: {
    readonly derivation: Derivation;
    readonly stored: readonly DisclosureValue[];
    readonly touched: string;
    readonly members: readonly string[];
  }) => {
    const written: { dimensionKey: string; valueNumeric: string | null }[] = [];
    const calculator = new DerivationCalculator(
      { all: () => new Map([[input.derivation.element, input.derivation]]) } as unknown as Derivations,
      {
        forReport: () => Promise.resolve([...input.stored]),
        writeDerived: (value: { key: DisclosureValueKey; valueNumeric: string | null }) => {
          written.push({ dimensionKey: value.key.dimensionKey, valueNumeric: value.valueNumeric });
          return Promise.resolve();
        },
      } as unknown as DisclosureValueStore,
      { forReport: () => Promise.resolve([]) } as unknown as DerivationInputStore,
      { targetAxes: () => new Map(), classificationAxes: () => new Set(['TypeOfWasteAxis']) },
    );
    await calculator.recompute({
      reportId: 'report',
      standard: 'vsme',
      touched: new Set([input.touched]),
      members: new Set(input.members),
    });
    return written;
  };
  const row = (elementKey: string, dimensionKey: string, valueNumeric: string | null) =>
    aStoredValue({ elementKey, dimensionKey, valueNumeric });

  it('adds an element’s two parts into its total’s row, and writes no other', async () => {
    const stored = [row(FUELS, 'RenewableEnergyMember', '120'), row(FUELS, 'NonRenewableEnergyMember', '380')];
    expect(await run({ derivation: energy, stored, touched: FUELS, members: ['RenewableEnergyMember'] })).toEqual([
      { dimensionKey: TOTAL, valueNumeric: '500' },
    ]);
  });

  it('replaces a total typed before it was worked out, and clears it once no part is left', async () => {
    const typed = row(FUELS, TOTAL, '900');
    const stored = [typed, row(FUELS, 'RenewableEnergyMember', '120')];
    expect(await run({ derivation: energy, stored, touched: FUELS, members: ['RenewableEnergyMember'] })).toEqual([
      { dimensionKey: TOTAL, valueNumeric: '120' },
    ]);
    const emptied = [typed, row(FUELS, 'RenewableEnergyMember', null)];
    expect(await run({ derivation: energy, stored: emptied, touched: FUELS, members: ['RenewableEnergyMember'] })).toEqual([
      { dimensionKey: TOTAL, valueNumeric: null },
    ]);
  });

  it('adds a kind of waste at the kind that moved, and leaves every other kind’s total alone', async () => {
    const stored = [
      row('DivertedMass', 'Paper', '4200'),
      row('DisposedMass', 'Paper', '300'),
      row('DivertedMass', 'Glass', '10'),
    ];
    expect(await run({ derivation: waste, stored, touched: 'DisposedMass', members: ['Paper'] })).toEqual([
      { dimensionKey: 'Paper', valueNumeric: '4500' },
    ]);
  });

  it('writes nothing at a member no part is held at — a volume answered is no kilogram', async () => {
    const stored = [row('DivertedMass', 'Paper', '4200')];
    expect(await run({ derivation: waste, stored, touched: 'DivertedMass', members: ['Paper', 'Glass'] })).toEqual([
      { dimensionKey: 'Paper', valueNumeric: '4200' },
    ]);
  });
});
