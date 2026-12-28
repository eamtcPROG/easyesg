import { getTranslations } from 'next-intl/server';
import { GROVE, Grove } from '../shared/grove';
import { BAND_GROUND, MarketingBand } from '../shared/marketing-band';
import { MARKETING_BAND } from '../shared/marketing-bands';
import { MarketingColumns } from '../shared/marketing-columns';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { MarketingTitle } from '../shared/marketing-title';
import styles from './marketing-readers.module.css';

/** Everyone who might see a company's answers, from the most to the least. */
const READERS = ['team', 'recipient', 'support', 'others'] as const;

/** Who sees what is entered, a line to each: S-29's tenant isolation, encryption and residency in the reader's words. */
export async function MarketingReaders() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.readers`);

  return (
    <MarketingBand band={MARKETING_BAND.READERS} ground={BAND_GROUND.DEEP}>
      <Grove kind={GROVE.DARK} />
      <MarketingColumns>
        <div>
          <MarketingTitle band={MARKETING_BAND.READERS}>{t('title')}</MarketingTitle>
          <p className={styles.lede}>{t('lede')}</p>
        </div>
        <dl className={styles.readers}>
          {READERS.map((reader) => (
            <div key={reader} className={styles.reader}>
              <dt>{t(`${reader}.who`)}</dt>
              <dd className={styles.what}>{t(`${reader}.what`)}</dd>
            </div>
          ))}
        </dl>
      </MarketingColumns>
    </MarketingBand>
  );
}
