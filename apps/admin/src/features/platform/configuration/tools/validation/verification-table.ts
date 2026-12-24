import { searchFolded } from '@easyesg/i18n';
import { RULE_KIND, VERDICT, type Verdict } from '@easyesg/validation';
import { CONSOLE_LOCALE } from '~/i18n';
import { ROW_CHANGE, eitherHalf, placedBy, type EditedRow } from '../editing/edited-rows';
import type { VocabularyNames } from '../editing/vocabulary-names';
import type { VerificationRule } from './verification-rules';

/**
 * Which rules the table shows, and under which heading (task 295.4; `A-05-validation`): grouped by the module of the
 * question a rule is about, in the standard's order, with the rule over the whole report first; narrowed by a word and
 * by the result a rule gives.
 */
export const VERIFICATION_SHOW = { ALL: 'all', ...VERDICT, CHANGED: 'changed' } as const;

export type VerificationShow = Verdict | typeof VERIFICATION_SHOW.ALL | typeof VERIFICATION_SHOW.CHANGED;

/** The filter an address asks for, or every rule for one that is not this table's. */
export const verificationShowOf = (asked: string | undefined): VerificationShow =>
  Object.values(VERIFICATION_SHOW).find((show) => show === asked) ?? VERIFICATION_SHOW.ALL;

/** The headings that are no module's. A module's own key is its heading's. */
export const VERIFICATION_GROUP = {
  /** What the draft adds, until it is published: a rule being written does not move as its question is chosen. */
  NEW: 'new',
  /** The rule over every figure of the report. */
  REPORT: 'report',
  /** A rule in force whose question no registered version has. */
  UNPLACED: 'unplaced',
} as const;

type OwnGroup = (typeof VERIFICATION_GROUP)[keyof typeof VERIFICATION_GROUP];

/** Whether a heading's key is one of these rather than a module's. */
export const isOwnGroup = (key: string): key is OwnGroup => Object.values(VERIFICATION_GROUP).some((group) => group === key);

type Row = EditedRow<VerificationRule>;
type Names = Pick<VocabularyNames, 'questions' | 'modules'>;

export function verificationGroupOf(rule: VerificationRule, names: Names): string {
  if (rule.kind === RULE_KIND.YEAR_OVER_YEAR) return VERIFICATION_GROUP.REPORT;
  const [first] = rule.questions;
  const module = first === undefined ? undefined : names.questions.get(first.element)?.module;
  return module ?? VERIFICATION_GROUP.UNPLACED;
}

const shows = (row: Row, show: VerificationShow): boolean => {
  if (show === VERIFICATION_SHOW.ALL) return true;
  if (show === VERIFICATION_SHOW.CHANGED) return row.change !== ROW_CHANGE.NONE;
  return placedBy(row).verdict === show;
};

export const countVerifications = (rows: readonly Row[], show: VerificationShow): number =>
  rows.filter((row) => shows(row, show)).length;

/** The filters worth offering: every rule, each result some rule gives, and what changed — with the chosen one kept. */
export const verificationShows = (rows: readonly Row[], chosen: VerificationShow): readonly VerificationShow[] =>
  Object.values(VERIFICATION_SHOW).filter(
    (show) =>
      show === VERIFICATION_SHOW.ALL ||
      show === VERIFICATION_SHOW.CHANGED ||
      show === chosen ||
      countVerifications(rows, show) > 0,
  );

export interface VerificationGroup {
  readonly key: string;
  readonly rows: readonly Row[];
}

export function verificationGroups(input: {
  readonly rows: readonly Row[];
  readonly names: Names;
  readonly show: VerificationShow;
  readonly search: string;
}): readonly VerificationGroup[] {
  const { names } = input;
  const words = searchFolded({ text: input.search, locale: CONSOLE_LOCALE });
  const named = (rule: VerificationRule) =>
    rule.questions.some(({ element }) =>
      searchFolded({ text: names.questions.get(element)?.name ?? '', locale: CONSOLE_LOCALE }).includes(words),
    );
  const groups = new Map<string, Row[]>(
    [...Object.values(VERIFICATION_GROUP), ...names.modules.keys()].map((key) => [key, []]),
  );
  for (const row of input.rows) {
    if (!shows(row, input.show) || (words !== '' && !eitherHalf(row, named))) continue;
    const key = row.change === ROW_CHANGE.ADDED ? VERIFICATION_GROUP.NEW : verificationGroupOf(placedBy(row), names);
    groups.get(key)?.push(row);
  }
  return [...groups].filter(([, rows]) => rows.length > 0).map(([key, rows]) => ({ key, rows }));
}

/** How many of the groups in force stand open by themselves: the report's own rule and the first module's. */
const OPEN_AT_FIRST = 2;

/**
 * Whether a group's rows are drawn (`A-05-validation`): sixty rules are found by their module, so all but the first
 * stand closed — unless the reader turned one, or there is a row in it to be seen: a rule just added, or one standing
 * open.
 */
export function standsOpen(input: {
  readonly groups: readonly VerificationGroup[];
  readonly group: VerificationGroup;
  readonly folds: ReadonlyMap<string, boolean>;
  readonly opened: ReadonlySet<string>;
}): boolean {
  const { group, folds } = input;
  const turned = folds.get(group.key);
  if (turned !== undefined) return turned;
  if (group.key === VERIFICATION_GROUP.NEW || group.rows.some((row) => input.opened.has(row.id))) return true;
  return input.groups.filter(({ key }) => key !== VERIFICATION_GROUP.NEW).indexOf(group) < OPEN_AT_FIRST;
}
