import { Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { BAND_GROUND, MarketingBand } from '../shared/marketing-band';
import { MARKETING_BAND } from '../shared/marketing-bands';
import { MarketingColumns } from '../shared/marketing-columns';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { MarketingTitle } from '../shared/marketing-title';
import styles from './marketing-answers.module.css';

const QUESTIONS = ['consultant', 'time', 'standard', 'filing'] as const;

/** Four questions a company asks before it starts, each answered in a line, and the way to the rest of them. */
export async function MarketingAnswers() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.answers`);

  return (
    <MarketingBand band={MARKETING_BAND.ANSWERS} ground={BAND_GROUND.PLAIN}>
      <MarketingColumns>
        <div>
          <MarketingTitle band={MARKETING_BAND.ANSWERS}>{t('title')}</MarketingTitle>
          <p className={styles.more}>
            <Link className={styles.help} href={ROUTES.HELP_CENTRE}>
              {t('help')}
            </Link>
          </p>
        </div>
        <div className={styles.questions}>
          {QUESTIONS.map((question) => (
            <details key={question} className={styles.entry}>
              <summary className={styles.question}>
                {t(`${question}.question`)}
                <Plus aria-hidden="true" className={styles.mark} />
              </summary>
              <p className={styles.answer}>{t(`${question}.answer`)}</p>
            </details>
          ))}
        </div>
      </MarketingColumns>
    </MarketingBand>
  );
}
