import { RULE_FAMILY, type RuleFamily } from '@easyesg/contracts';
import { FACTOR_SHOW, type FactorShow } from '../factors/factor-table';
import { THRESHOLD_SHOW, type ThresholdShow } from '../thresholds/threshold-table';
import { VERIFICATION_SHOW, type VerificationShow } from '../validation/verification-table';

/**
 * A-05's three views (task 294; `design_spec.md` §4.7), one per rule family: the emission factors, which are the
 * screen's own address, the applicability thresholds and the validation rules.
 *
 * **Named for the reader of an address and mapped to the family**, rather than written as the family's wire value: the
 * wire's `applicability` is an engineering word, and an address is a place a person may read or be sent.
 */
export const RULES_VIEW = {
  FACTORS: 'factors',
  THRESHOLDS: 'thresholds',
  VALIDATION: 'validation',
} as const;

export type RulesView = (typeof RULES_VIEW)[keyof typeof RULES_VIEW];

export const FAMILY_OF_VIEW: Readonly<Record<RulesView, RuleFamily>> = {
  [RULES_VIEW.FACTORS]: RULE_FAMILY.FACTOR_SET,
  [RULES_VIEW.THRESHOLDS]: RULE_FAMILY.APPLICABILITY,
  [RULES_VIEW.VALIDATION]: RULE_FAMILY.VALIDATION_RULES,
};

export type RulesShow = FactorShow | ThresholdShow | VerificationShow;

const SHOWS: Readonly<Record<RulesView, readonly RulesShow[]>> = {
  [RULES_VIEW.FACTORS]: Object.values(FACTOR_SHOW),
  [RULES_VIEW.THRESHOLDS]: Object.values(THRESHOLD_SHOW),
  [RULES_VIEW.VALIDATION]: Object.values(VERIFICATION_SHOW),
};

/**
 * A-05's addressable state (UX-4). An absent key is its default — the factors, every row, the draft or the newest
 * revision — and a default is never written.
 *
 * **What is typed is not here**: a draft is saved on the server before anybody else can be sent to it, and the word in
 * the table's search narrows rows already on the page while a change is being made among them.
 */
export interface RulesSearch {
  readonly view?: Exclude<RulesView, typeof RULES_VIEW.FACTORS>;
  /** Which of the open view's rows its table shows. */
  readonly show?: RulesShow;
  /** The published factor revision being read, as `<scope>-<revision>`: a revision's number is its scope's own. */
  readonly revision?: string;
}

const REVISION = /^[a-z0-9_-]+-\d+$/u;

export const rulesViewOf = (search: Pick<RulesSearch, 'view'>): RulesView => search.view ?? RULES_VIEW.FACTORS;

/** What the router hands `validateSearch`, narrowed: a view, a filter or a revision this screen does not know is none. */
export function readRulesSearch(raw: Record<string, unknown>): RulesSearch {
  const view = raw.view === RULES_VIEW.THRESHOLDS || raw.view === RULES_VIEW.VALIDATION ? raw.view : undefined;
  const show = SHOWS[rulesViewOf({ view })].find((known) => known === raw.show && known !== FACTOR_SHOW.ALL);
  const revision =
    view === undefined && typeof raw.revision === 'string' && REVISION.test(raw.revision) ? raw.revision : undefined;
  return {
    ...(view === undefined ? {} : { view }),
    ...(show === undefined ? {} : { show }),
    ...(revision === undefined ? {} : { revision }),
  };
}

export const withRulesView = (view: RulesView): RulesSearch => readRulesSearch({ view });

/** The change that shows other rows of the open view, everything else as it is. */
export const withRulesShow =
  (show: RulesShow) =>
  (search: RulesSearch): RulesSearch =>
    readRulesSearch({ ...search, show });

export const revisionAddress = (input: { readonly scope: string; readonly revision: number }): string =>
  `${input.scope}-${input.revision}`;

/** The change that opens a published revision, or — with none — the draft, or the newest where there is no draft. */
export const withRevision =
  (revision: string | null) =>
  (search: RulesSearch): RulesSearch =>
    readRulesSearch({ ...search, revision: revision ?? undefined });
