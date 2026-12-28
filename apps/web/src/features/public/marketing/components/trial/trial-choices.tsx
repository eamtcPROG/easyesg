import { useTranslations } from 'next-intl';
import { TRIAL_ANSWERS, type TrialAnswer } from '../../tools/trial-answer';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import styles from './trial-choices.module.css';

/** The three answers as toggles, one pressed. */
export function TrialChoices({
  answer,
  onChoose,
}: {
  readonly answer: TrialAnswer;
  readonly onChoose: (answer: TrialAnswer) => void;
}) {
  const t = useTranslations(`${MARKETING_MESSAGES}.trial`);

  return (
    <div className={styles.choices} role="group" aria-label={t('pick')}>
      {TRIAL_ANSWERS.map((choice) => (
        <button
          key={choice}
          type="button"
          className={styles.choice}
          aria-pressed={choice === answer}
          onClick={() => onChoose(choice)}
        >
          {t(`${choice}.answer`)}
        </button>
      ))}
    </div>
  );
}
