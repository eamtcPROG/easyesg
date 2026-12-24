import { useFormatter, useTranslations } from 'next-intl';
import { SAMPLE_REPORT } from '../../tools/sample-report';
import { TRIAL_ANSWER, type TrialAnswer } from '../../tools/trial-answer';
import { digitsOf } from '../../tools/typed-figure';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { TrialField } from './trial-field';
import styles from './trial-question.module.css';

/** The question the chosen answer belongs to: electricity to type a figure for, accidents at zero, water with a reason. */
export function TrialQuestion({
  answer,
  typed,
  onType,
}: {
  readonly answer: TrialAnswer;
  /** The digits typed, without separators. */
  readonly typed: string;
  readonly onType: (digits: string) => void;
}) {
  const t = useTranslations(`${MARKETING_MESSAGES}.trial`);
  const format = useFormatter();
  const written = (value: number) => format.number(value, 'integer');

  return (
    <div className={styles.question}>
      {answer === TRIAL_ANSWER.NUMBER ? (
        <TrialField
          key={answer}
          label={t('number.question')}
          unit={t('number.unit')}
          value={typed === '' ? '' : written(Number(typed))}
          onChange={(text) => onType(digitsOf(text))}
        />
      ) : null}
      {answer === TRIAL_ANSWER.ZERO ? (
        <TrialField
          key={answer}
          label={t('zero.question')}
          unit={t('zero.unit')}
          value={written(SAMPLE_REPORT.accidents)}
        />
      ) : null}
      {answer === TRIAL_ANSWER.GAP ? (
        <TrialField key={answer} label={t('gap.question')} value={t('gap.reason')} />
      ) : null}
    </div>
  );
}
