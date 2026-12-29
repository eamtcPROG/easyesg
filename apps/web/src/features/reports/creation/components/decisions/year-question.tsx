import { RadioGroup, RecordSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { PERIODS_MESSAGES } from '@/features/periods/components/shared/periods-messages';
import { FIELD_PROBLEM, type FieldProblem } from '@/lib/period-fields';
import { isChoosable, YEAR_STANDING, type OfferedYear, type YearStanding } from '../../tools/offered-years';
import { CREATION_QUESTION } from '../../tools/unanswered-question';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';
import { NewReportNoYearLeft } from '../states/new-report-no-year-left';
import { NewReportNoYearOpen } from '../states/new-report-no-year-open';
import { headingOf, QUESTION_ID } from './question-ids';

const ID = QUESTION_ID[CREATION_QUESTION.YEAR];

/** Why a year cannot be chosen, on its card; a year that can says nothing. */
const REASON = {
  [YEAR_STANDING.TO_OPEN]: null,
  [YEAR_STANDING.OPEN]: null,
  [YEAR_STANDING.REPORTED]: 'reported',
  [YEAR_STANDING.LOCKED]: 'locked',
} as const satisfies Record<YearStanding, string | null>;

/**
 * Which year the report is for (task 312) — the question that took the period's place: a first-time reader knows the year
 * their figures are for and has never met a period.
 *
 * **Nothing is chosen for them** (project owner, 30 Sep 2026, on S-14): a wrong year is the expensive mistake, and the
 * one nothing later shows. **A year that cannot be chosen is still listed, saying why** (UX-13), so a filed year does not
 * look like one the screen forgot.
 *
 * What the chosen year brings with it — its dates, its due date — stands beneath the years, given by the form.
 */
export function YearQuestion({
  years,
  year,
  mayOpen,
  problem,
  onChooseAction,
  children,
}: {
  readonly years: readonly OfferedYear[];
  readonly year?: number;
  /** Whether the reader opens years; one who does not is told who does (FR-21). */
  readonly mayOpen: boolean;
  /** Why the year is marked: none was chosen, or somebody else holds the one that was. */
  readonly problem?: FieldProblem;
  readonly onChooseAction: (year: number) => void;
  /** What stands beneath a chosen year. */
  readonly children?: ReactNode;
}) {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.year`);
  // A held year is S-14's refusal, in S-14's words.
  const tPeriod = useTranslations(`${PERIODS_MESSAGES}.record`);

  if (!years.some(isChoosable)) {
    return (
      <RecordSection id={ID} heading={t('title')}>
        {mayOpen ? <NewReportNoYearLeft /> : <NewReportNoYearOpen />}
      </RecordSection>
    );
  }

  const errorFor = (): string | undefined => {
    if (problem === undefined) return undefined;
    return problem === FIELD_PROBLEM.TAKEN ? tPeriod('fiscalYearHeld') : t('missing');
  };

  return (
    <RecordSection id={ID} heading={t('title')} description={t('hint')}>
      <RadioGroup
        className={styles.years}
        labelledBy={headingOf(ID)}
        required
        value={year === undefined ? undefined : String(year)}
        onValueChange={(value) => onChooseAction(Number(value))}
        error={errorFor()}
        options={years.map((offered) => {
          const reason = REASON[offered.standing];
          return {
            // A year as a string, never a number ICU would group.
            value: String(offered.year),
            label: String(offered.year),
            description: reason === null ? undefined : t(reason),
            disabled: !isChoosable(offered),
          };
        })}
      />
      {mayOpen ? null : <p className={styles.aside}>{t('othersOpenedBy')}</p>}
      {children}
    </RecordSection>
  );
}
