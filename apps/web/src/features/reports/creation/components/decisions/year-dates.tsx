import { DateField, periodRangeIsOrdered, TextLink } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { PERIODS_MESSAGES } from '@/features/periods/components/shared/periods-messages';
import { dateRange } from '@/lib/date-range';
import { calendarDayOf } from '@/lib/legal-date';
import { FIELD_PROBLEM, type FieldProblem } from '@/lib/period-fields';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';
import { DATE_ID } from './question-ids';
import { StatedFact } from './stated-fact';

/** Why each date is marked, where it is. */
export interface DateProblems {
  readonly start?: FieldProblem;
  readonly end?: FieldProblem;
}

/**
 * The dates a year will be opened with (task 312): the calendar year, said, with *Change dates* beside it — the answer
 * most companies need read once and never touch — and S-14's two fields in the sentence's place once it is pressed.
 *
 * **The press moves the reader to the first of them.** The button they pressed is gone, and a keyboard left on nothing
 * starts again from the top of the page.
 */
export function YearDates({
  start,
  end,
  changing,
  problems,
  onChangeAction,
  onEditAction,
}: {
  readonly start: string;
  readonly end: string;
  readonly changing: boolean;
  readonly problems: DateProblems;
  readonly onChangeAction: () => void;
  readonly onEditAction: (patch: { readonly start?: string; readonly end?: string }) => void;
}) {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.year`);
  const tPeriod = useTranslations(`${PERIODS_MESSAGES}.record`);
  const format = useFormatter();

  if (!changing) {
    return (
      <dl className={styles.stated}>
        <StatedFact
          label={t('dates')}
          action={
            <TextLink asChild>
              <button type="button" className={styles.changeDates} onClick={onChangeAction}>
                {t('changeDates')}
              </button>
            </TextLink>
          }
        >
          {dateRange({ format, from: calendarDayOf(start), to: calendarDayOf(end), as: 'calendar' })}
        </StatedFact>
      </dl>
    );
  }

  const wordsFor = (input: { readonly problem?: FieldProblem; readonly missing: string }): string | undefined => {
    if (input.problem === FIELD_PROBLEM.MISSING) return input.missing;
    return input.problem === FIELD_PROBLEM.OVERLAPS ? tPeriod('datesOverlap') : undefined;
  };
  const ordered = periodRangeIsOrdered({ start, end });

  return (
    <div className={styles.dates}>
      <DateField
        id={DATE_ID.start}
        // The fields replace the button that was pressed, so the reader is put on the first (the docblock above).
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        label={tPeriod('start')}
        error={wordsFor({ problem: problems.start, missing: tPeriod('startRequired') })}
        value={start}
        onChange={(event) => onEditAction({ start: event.target.value })}
      />
      <DateField
        id={DATE_ID.end}
        label={tPeriod('end')}
        // Said as soon as it is true, on the day most likely mistyped, as S-14's picker says it.
        error={
          wordsFor({ problem: problems.end, missing: tPeriod('endRequired') }) ?? (ordered ? undefined : t('rangeInvalid'))
        }
        min={start || undefined}
        value={end}
        onChange={(event) => onEditAction({ end: event.target.value })}
      />
    </div>
  );
}
