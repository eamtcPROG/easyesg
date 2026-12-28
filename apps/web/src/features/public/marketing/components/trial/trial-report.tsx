import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { SAMPLE_REPORT, electricityFigures } from '../../tools/sample-report';
import { TRIAL_ANSWER, type TrialAnswer } from '../../tools/trial-answer';
import { Drawing } from '../shared/drawing';
import { MARKETING_DRAWING } from '../shared/marketing-drawings';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { TrialLine } from './trial-line';
import styles from './trial-report.module.css';

const LEAF = {
  [TRIAL_ANSWER.NUMBER]: MARKETING_DRAWING.LEAF_NUMBER,
  [TRIAL_ANSWER.ZERO]: MARKETING_DRAWING.LEAF_ZERO,
  [TRIAL_ANSWER.GAP]: MARKETING_DRAWING.LEAF_GAP,
} as const;

/**
 * The report the answer goes into, the leaf sitting on its edge: a figure becomes energy and emissions, a zero is
 * printed as a zero, and a gap is printed as one with its reason given beside the question.
 *
 * Its lines are a live region, so what an answer changed is said as well as marked.
 */
export function TrialReport({
  answer,
  kilowattHours,
}: {
  readonly answer: TrialAnswer;
  readonly kilowattHours: number;
}) {
  const t = useTranslations(MARKETING_MESSAGES);
  const { megawattHours, tonnes } = electricityFigures(kilowattHours);
  const isGap = answer === TRIAL_ANSWER.GAP;

  return (
    <div className={styles.desk}>
      <div className={styles.paper}>
        <Drawing key={answer} drawing={LEAF[answer]} className={styles.leaf} />
        <p className={styles.title}>{t('sample.report')}</p>
        <dl aria-live="polite">
          <TrialLine name={t('sample.electricity')} marked={answer === TRIAL_ANSWER.NUMBER}>
            {t('figures.megawattHours', { value: megawattHours })}
          </TrialLine>
          <TrialLine name={t('sample.emissions')} marked={answer === TRIAL_ANSWER.NUMBER}>
            {t.rich('figures.tonnes', {
              value: tonnes,
              sub: (chunks: ReactNode) => <sub className={styles.sub}>{chunks}</sub>,
              rest: (chunks: ReactNode) => chunks,
            })}
          </TrialLine>
          <TrialLine name={t('sample.accidents')} marked={answer === TRIAL_ANSWER.ZERO}>
            {t('figures.plain', { value: SAMPLE_REPORT.accidents })}
          </TrialLine>
          <TrialLine name={t('sample.water')} marked={isGap}>
            {isGap
              ? t('sample.notAvailable')
              : t('figures.cubicMetres', { value: SAMPLE_REPORT.waterCubicMetres })}
          </TrialLine>
        </dl>
      </div>
    </div>
  );
}
