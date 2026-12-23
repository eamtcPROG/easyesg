import type { RuleDraft, RuleFamilySet, RuleRevision } from '@easyesg/contracts';
import type { DecimalFormatter } from '@easyesg/i18n';
import { revisionAddress } from '../address/rules-search';
import { inForceOf } from '../editing/in-force';
import type { WorkingSet } from '../editing/set-editor';
import { factorLabelOf, readFactorSources, type FactorHeader, type FactorSource } from './factor-sources';

/**
 * Which periods a factor revision covers, and what publishing one does to those in force (task 295.2; FR-71;
 * `architecture.md` §12.5.6's task-295 row (4)). A revision applies to the periods that start inside its window; a bound
 * not stated is the empty text here, as its field holds it, and sorts before every day.
 *
 * **What publishing will do is foretold, not decided**: the api reads the schedule as it stands when the publication
 * arrives, and refuses an overlap whatever this said. It is worked out here so the operator reads it before pressing.
 */
export type FactorWorking = WorkingSet<FactorSource, FactorHeader>;

const startOf = (revision: Pick<RuleRevision, 'validFrom'>): string => revision.validFrom ?? '';

/** The latest window first, as the cards stand. */
export const revisionsByStart = (revisions: readonly RuleRevision[]): readonly RuleRevision[] =>
  [...revisions].sort((a, b) => (startOf(a) < startOf(b) ? 1 : -1));

export const WINDOW_EFFECT = {
  /** Nothing in force covers any of these periods. */
  JOINS: 'joins',
  /** The same periods as a revision in force: it takes that one's place. */
  REPLACES: 'replaces',
  /** It starts inside one with no end, which ends that day. */
  ENDS: 'ends',
  /** It meets one it may neither replace nor end. */
  OVERLAPS: 'overlaps',
} as const;

export type WindowEffect =
  | { readonly kind: typeof WINDOW_EFFECT.JOINS }
  | {
      readonly kind: typeof WINDOW_EFFECT.REPLACES | typeof WINDOW_EFFECT.OVERLAPS;
      readonly revision: number;
    }
  | {
      readonly kind: typeof WINDOW_EFFECT.ENDS;
      readonly revision: number;
      /** The day from which no revision has factors, where the one that ends this one ends too; it had none to end by. */
      readonly uncoveredFrom: string | null;
    };

type Window = Pick<FactorHeader, 'validFrom' | 'validTo'>;

const meets = (window: Window, revision: RuleRevision): boolean =>
  (window.validTo === '' || startOf(revision) < window.validTo) &&
  (revision.validTo === null || window.validFrom < revision.validTo);

export function windowEffect(input: { readonly revisions: readonly RuleRevision[]; readonly window: Window }): WindowEffect {
  const { window } = input;
  const met = revisionsByStart(input.revisions).filter((revision) => meets(window, revision)).reverse();
  const [first] = met;
  if (first === undefined) return { kind: WINDOW_EFFECT.JOINS };
  const alone = met.length === 1;
  if (alone && startOf(first) === window.validFrom && (first.validTo ?? '') === window.validTo) {
    return { kind: WINDOW_EFFECT.REPLACES, revision: first.revision };
  }
  if (alone && first.validTo === null && startOf(first) < window.validFrom) {
    return { kind: WINDOW_EFFECT.ENDS, revision: first.revision, uncoveredFrom: window.validTo === '' ? null : window.validTo };
  }
  return { kind: WINDOW_EFFECT.OVERLAPS, revision: first.revision };
}

/**
 * The revision a draft is compared with: the one that covers the periods it starts at, or the last before them — what
 * those organizations would go on using were it never published.
 */
export function comparedRevision(input: {
  readonly revisions: readonly RuleRevision[];
  readonly validFrom: string;
}): RuleRevision | null {
  const latestFirst = revisionsByStart(input.revisions);
  return latestFirst.find((revision) => startOf(revision) <= input.validFrom) ?? latestFirst.at(-1) ?? null;
}

/**
 * Which published revision the screen is reading, or `null` for the draft: the one its address names, and otherwise the
 * draft where there is one, or the last published. An address that names none this set has is no address.
 */
export function shownRevision(input: {
  readonly set: Pick<RuleFamilySet, 'scope' | 'revisions'>;
  readonly address: string | undefined;
  readonly drafted: boolean;
}): RuleRevision | null {
  const { scope, revisions } = input.set;
  const addressed = revisions.find(({ revision }) => revisionAddress({ scope, revision }) === input.address);
  if (addressed !== undefined || input.drafted) return addressed ?? null;
  return inForceOf(input.set);
}

export const openFactors = (input: {
  readonly from: Pick<RuleRevision | RuleDraft, 'payload' | 'validFrom' | 'validTo'>;
  readonly format: DecimalFormatter;
}): FactorWorking => ({
  header: {
    label: factorLabelOf(input.from.payload),
    validFrom: input.from.validFrom ?? '',
    validTo: input.from.validTo ?? '',
  },
  items: readFactorSources({ payload: input.from.payload, format: input.format }),
});

/** A year on from a day a window starts, as a reporting period follows another. */
const yearAfter = (date: string): string => {
  const next = `${Number(date.slice(0, 4)) + 1}${date.slice(4)}`;
  return next.endsWith('-02-29') ? next.replace('-02-29', '-03-01') : next;
};

/**
 * The next revision, started from one in force: its factors, for the periods from the day that one ends — or, where it
 * has no end, from a year after it starts, an update being a year's. **Never from the day it starts itself**: that is a
 * correction, which would take its place for every period it covers. Its label is the operator's to write.
 */
export function nextFactors(input: { readonly from: RuleRevision; readonly format: DecimalFormatter }): FactorWorking {
  const { validFrom, validTo } = input.from;
  const start = validTo ?? (validFrom === null ? '' : yearAfter(validFrom));
  return { ...openFactors(input), header: { label: '', validFrom: start, validTo: '' } };
}
