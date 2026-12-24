import { getTranslations } from 'next-intl/server';
import { BAND_GROUND, MarketingBand } from '../shared/marketing-band';
import { MARKETING_BAND } from '../shared/marketing-bands';
import { MarketingColumns } from '../shared/marketing-columns';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { MarketingTitle } from '../shared/marketing-title';
import { BlownLeaves } from './blown-leaves';
import { FilesScene } from './files-scene';

/** What the reader leaves with: the two files, drawn as they come. */
export async function MarketingFiles() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.files`);

  return (
    <MarketingBand band={MARKETING_BAND.FILES} ground={BAND_GROUND.MID}>
      <BlownLeaves />
      <MarketingColumns>
        <MarketingTitle band={MARKETING_BAND.FILES}>{t('title')}</MarketingTitle>
        <FilesScene />
      </MarketingColumns>
    </MarketingBand>
  );
}
