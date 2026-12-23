import { GHG_SCOPE, isGhgScope, type GhgScope } from '@easyesg/contracts';
import type { DecimalFormatter } from '@easyesg/i18n';
import type { Item } from '../editing/edited-rows';
import { decimalTyped, sameNumber, typedDecimal } from '../editing/typed-decimal';

/**
 * A factor set between what the store holds and what A-05's table edits (task 295.2; FR-71) — a source its row, its
 * factor and its conversions as typed text, its key the row's name. Read leniently: a draft may have been saved with a
 * field still empty, and whether a set is whole is asked at its publication.
 */
export interface FactorUnit {
  readonly unit: string;
  /** How many MWh one of the unit holds, as typed. */
  readonly megawattHours: string;
}

export interface FactorSource {
  readonly key: string;
  readonly ghgScope: GhgScope;
  /** Tonnes of CO₂e per MWh, as typed. */
  readonly factor: string;
  readonly units: readonly FactorUnit[];
  readonly reference: string;
}

/** A revision's own fields. A bound not stated is the empty text, as its field holds it. */
export interface FactorHeader {
  readonly label: string;
  readonly validFrom: string;
  readonly validTo: string;
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

export const factorLabelOf = (payload: Readonly<Record<string, unknown>>): string => text(payload.label);

export function readFactorSources(input: {
  readonly payload: Readonly<Record<string, unknown>>;
  readonly format: DecimalFormatter;
}): readonly Item<FactorSource>[] {
  const { payload, format } = input;
  const sources: readonly unknown[] = Array.isArray(payload.sources) ? payload.sources : [];
  return sources.filter(isRecord).map((source) => {
    const key = text(source.key);
    return {
      id: key,
      value: {
        key,
        ghgScope: isGhgScope(source.ghgScope) ? source.ghgScope : GHG_SCOPE.SCOPE_1,
        factor: typedDecimal({ value: source.emissionFactor, format }),
        units: Object.entries(isRecord(source.units) ? source.units : {}).map(([unit, megawattHours]) => ({
          unit,
          megawattHours: typedDecimal({ value: megawattHours, format }),
        })),
        reference: text(source.reference),
      },
    };
  });
}

export const factorSetPayload = (input: {
  readonly label: string;
  readonly sources: readonly Item<FactorSource>[];
  readonly format: DecimalFormatter;
}): Record<string, unknown> => ({
  label: input.label.trim(),
  sources: input.sources.map(({ value }) => ({
    key: value.key,
    ghgScope: value.ghgScope,
    emissionFactor: decimalTyped({ text: value.factor, format: input.format }) ?? '',
    units: Object.fromEntries(
      value.units.map((each) => [each.unit, decimalTyped({ text: each.megawattHours, format: input.format }) ?? '']),
    ),
    reference: value.reference.trim(),
  })),
});

/** Whether two rows say the same — a number by its value, and the units whatever order they were added in. */
export function sameFactorSource(input: {
  readonly a: FactorSource;
  readonly b: FactorSource;
  readonly format: DecimalFormatter;
}): boolean {
  const { a, b, format } = input;
  const unitsOfB = new Map(b.units.map((each) => [each.unit, each.megawattHours]));
  return (
    a.ghgScope === b.ghgScope &&
    a.reference.trim() === b.reference.trim() &&
    sameNumber({ a: a.factor, b: b.factor, format }) &&
    a.units.length === b.units.length &&
    a.units.every((each) => {
      const other = unitsOfB.get(each.unit);
      return other !== undefined && sameNumber({ a: each.megawattHours, b: other, format });
    })
  );
}

/** A source the operator adds, with nothing in it yet but what its name says. */
export const newFactorSource = (key: string): FactorSource => ({
  key,
  ghgScope: GHG_SCOPE.SCOPE_1,
  factor: '',
  units: [],
  reference: '',
});
