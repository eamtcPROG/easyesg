import { APPLICABILITY_CONDITION } from '@easyesg/contracts';
import { searchFolded } from '@easyesg/i18n';
import { CONSOLE_LOCALE } from '~/i18n';
import { ROW_CHANGE, eitherHalf, placedBy, type EditedRow } from '../editing/edited-rows';
import type { VocabularyNames } from '../editing/vocabulary-names';
import type { ThresholdRule } from './threshold-rules';

/**
 * Which thresholds the table shows, and under which heading (task 295.3; `A-05-thresholds`) — by what decides them: the
 * number of employees, the sector, a site, or any other answer. *Schimbate* joins the board's five, as the factors'
 * table has it: sixty rows down, a change made last week is otherwise found by reading them all. A rule the draft adds
 * stands over the groups until it is published, whatever it is being made to turn on.
 */
export const THRESHOLD_GROUP = {
  EMPLOYEES: 'employees',
  SECTOR: 'sector',
  SITES: 'sites',
  OTHER: 'other',
} as const;

export type ThresholdGroup = (typeof THRESHOLD_GROUP)[keyof typeof THRESHOLD_GROUP];

export const THRESHOLD_SHOW = { ALL: 'all', ...THRESHOLD_GROUP, CHANGED: 'changed' } as const;

export type ThresholdShow = (typeof THRESHOLD_SHOW)[keyof typeof THRESHOLD_SHOW];

/** The filter an address asks for, or every rule for one that is not this table's. */
export const thresholdShowOf = (asked: string | undefined): ThresholdShow =>
  Object.values(THRESHOLD_SHOW).find((show) => show === asked) ?? THRESHOLD_SHOW.ALL;

/** The heading over what the draft adds. */
export const NEW_THRESHOLDS = 'new';

/** B1's headcount — the one number the board gives a group of its own; a threshold on any other is *another answer*. */
const HEADCOUNT = 'NumberOfEmployees';

type Row = EditedRow<ThresholdRule>;

export function thresholdGroupOf(rule: ThresholdRule, names: Pick<VocabularyNames, 'questions'>): ThresholdGroup {
  switch (rule.kind) {
    case APPLICABILITY_CONDITION.NUMERIC_AT_LEAST:
      return rule.question === HEADCOUNT ? THRESHOLD_GROUP.EMPLOYEES : THRESHOLD_GROUP.OTHER;
    case APPLICABILITY_CONDITION.MEMBER_WITHIN:
      return names.questions.get(rule.question)?.bySection === true ? THRESHOLD_GROUP.SECTOR : THRESHOLD_GROUP.OTHER;
    case APPLICABILITY_CONDITION.ANY_ROW_ANSWERED:
      return THRESHOLD_GROUP.SITES;
    case APPLICABILITY_CONDITION.IS_TRUE:
      return THRESHOLD_GROUP.OTHER;
  }
}

interface Table {
  readonly rows: readonly Row[];
  readonly names: Pick<VocabularyNames, 'questions'>;
}

const shows = (row: Row, show: ThresholdShow, names: Table['names']): boolean => {
  if (show === THRESHOLD_SHOW.ALL) return true;
  if (show === THRESHOLD_SHOW.CHANGED) return row.change !== ROW_CHANGE.NONE;
  return thresholdGroupOf(placedBy(row), names) === show;
};

export const countThresholds = ({ rows, names }: Table, show: ThresholdShow): number =>
  rows.filter((row) => shows(row, show, names)).length;

export function thresholdGroups(
  input: Table & { readonly show: ThresholdShow; readonly search: string },
): readonly { readonly group: ThresholdGroup | typeof NEW_THRESHOLDS; readonly rows: readonly Row[] }[] {
  const { names } = input;
  const words = searchFolded({ text: input.search, locale: CONSOLE_LOCALE });
  // A rule is found by any question it asks for: the row names the first and counts the rest.
  const named = (rule: ThresholdRule) =>
    rule.elements.some((key) =>
      searchFolded({ text: names.questions.get(key)?.name ?? '', locale: CONSOLE_LOCALE }).includes(words),
    );
  const shown = input.rows.filter((row) => shows(row, input.show, names) && (words === '' || eitherHalf(row, named)));
  const inForce = shown.filter((row) => row.change !== ROW_CHANGE.ADDED);
  return [
    { group: NEW_THRESHOLDS, rows: shown.filter((row) => row.change === ROW_CHANGE.ADDED) } as const,
    ...Object.values(THRESHOLD_GROUP).map((group) => ({
      group,
      rows: inForce.filter((row) => thresholdGroupOf(placedBy(row), names) === group),
    })),
  ].filter(({ rows }) => rows.length > 0);
}
