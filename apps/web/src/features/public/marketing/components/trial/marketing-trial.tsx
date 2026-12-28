import { getTranslations } from 'next-intl/server';
import { BAND_GROUND, MarketingBand } from '../shared/marketing-band';
import { MARKETING_BAND } from '../shared/marketing-bands';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { MarketingTitle } from '../shared/marketing-title';
import { Trial } from './trial';

/** A question from the report, to answer on the spot: the product tried before an account is asked for. */
export async function MarketingTrial() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.trial`);

  return (
    <MarketingBand band={MARKETING_BAND.TRIAL} ground={BAND_GROUND.PLAIN}>
      <Trial title={<MarketingTitle band={MARKETING_BAND.TRIAL}>{t('title')}</MarketingTitle>} />
    </MarketingBand>
  );
}
