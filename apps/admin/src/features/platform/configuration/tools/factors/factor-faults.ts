import type { RuleRevision } from '@easyesg/contracts';
import type { DecimalFormatter } from '@easyesg/i18n';
import type { Item } from '../editing/edited-rows';
import { NUMBER_FAULT, isUnreadNumber, numberFaultIn } from '../editing/typed-decimal';
import { WINDOW_EFFECT, windowEffect } from './factor-revision';
import type { FactorHeader, FactorSource } from './factor-sources';

/**
 * What a factor revision still lacks before it can be published (task 295.2; UX-111) — a field left empty, a number that
 * is not one. **Whether the revision is a good one is the api's to say**: this asks only whether every field has been
 * filled in, so the operator is taken to it rather than told the content could not be read.
 */
export const FACTOR_FIELD = {
  LABEL: 'label',
  VALID_FROM: 'validFrom',
  VALID_TO: 'validTo',
  FACTOR: 'factor',
  UNITS: 'units',
  REFERENCE: 'reference',
} as const;

export type FactorField = (typeof FACTOR_FIELD)[keyof typeof FACTOR_FIELD];

export const FACTOR_FAULT = {
  ...NUMBER_FAULT,
  /** The revision ends on or before the day it starts. */
  ENDS_FIRST: 'ends-first',
  /** Its periods are partly those of a revision in force that it can neither replace nor end. */
  OVERLAPS: 'overlaps',
} as const;

export type FactorFaultKind = (typeof FACTOR_FAULT)[keyof typeof FACTOR_FAULT];

export interface FactorFault {
  readonly field: FactorField;
  /** The source whose field it is, or `null` for the revision's own. */
  readonly source: string | null;
  /** The unit whose conversion it is, where the field is a conversion. */
  readonly unit?: string;
  readonly fault: FactorFaultKind;
  /** What was typed, where the fault is a number's. */
  readonly text?: string;
}

/** A field's id on the page, which its message in the summary leads to. */
export const factorFieldId = (input: {
  readonly scope: string;
  readonly field: FactorField;
  readonly source?: string | null;
  readonly unit?: string;
}): string => ['factor', input.scope, input.source ?? null, input.field, input.unit ?? null].filter((part) => part !== null).join('-');

const factorOf = (source: FactorSource, format: DecimalFormatter): readonly FactorFault[] => {
  const found = numberFaultIn({ text: source.factor, format, above: false });
  return found === null ? [] : [{ field: FACTOR_FIELD.FACTOR, source: source.key, ...found }];
};

const unitsOf = (source: FactorSource, format: DecimalFormatter): readonly FactorFault[] =>
  source.units.length === 0
    ? [{ field: FACTOR_FIELD.UNITS, source: source.key, fault: FACTOR_FAULT.MISSING }]
    : source.units.flatMap(({ unit, megawattHours }) => {
        const found = numberFaultIn({ text: megawattHours, format, above: true });
        return found === null ? [] : [{ field: FACTOR_FIELD.UNITS, source: source.key, unit, ...found }];
      });

/** In the order the page has them: the revision's fields, then each source's. */
export function factorFaults(input: {
  readonly header: FactorHeader;
  readonly sources: readonly Item<FactorSource>[];
  readonly revisions: readonly RuleRevision[];
  readonly format: DecimalFormatter;
}): readonly FactorFault[] {
  const { header, sources, format } = input;
  const endsFirst = header.validTo !== '' && header.validTo <= header.validFrom;
  const overlaps =
    !endsFirst && windowEffect({ revisions: input.revisions, window: header }).kind === WINDOW_EFFECT.OVERLAPS;
  return [
    ...(header.label.trim() === '' ? [{ field: FACTOR_FIELD.LABEL, source: null, fault: FACTOR_FAULT.MISSING }] : []),
    ...(overlaps ? [{ field: FACTOR_FIELD.VALID_FROM, source: null, fault: FACTOR_FAULT.OVERLAPS }] : []),
    ...(endsFirst ? [{ field: FACTOR_FIELD.VALID_TO, source: null, fault: FACTOR_FAULT.ENDS_FIRST }] : []),
    ...sources.flatMap(({ value }) => [
      ...factorOf(value, format),
      ...unitsOf(value, format),
      ...(value.reference.trim() === ''
        ? [{ field: FACTOR_FIELD.REFERENCE, source: value.key, fault: FACTOR_FAULT.MISSING }]
        : []),
    ]),
  ];
}

const isUnread = (fault: FactorFaultKind): boolean =>
  fault !== FACTOR_FAULT.ENDS_FIRST && fault !== FACTOR_FAULT.OVERLAPS && isUnreadNumber(fault);

/** The ones that keep even a draft from being saved: a number nobody could read back, and an end before its start. */
export const factorFaultsInDraft = (faults: readonly FactorFault[]): readonly FactorFault[] =>
  faults.filter(({ fault }) => fault === FACTOR_FAULT.ENDS_FIRST || isUnread(fault));
