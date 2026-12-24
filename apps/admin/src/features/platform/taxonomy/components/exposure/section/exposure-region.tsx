import { useQuery } from '@tanstack/react-query';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { ScreenCardTable } from '~/shared/screen-card-table';
import { taxonomyExposureQuery } from '../../../queries/taxonomy-console';
import { TaxonomyReadArms } from '../../states/taxonomy-read-arms';
import { EXPOSURE_MESSAGES } from '../shared/exposure-messages';
import { ExposureNone } from '../states/exposure-none';
import { ExposureByOrganization } from '../tables/exposure-by-organization';
import { ExposureByVersion } from '../tables/exposure-by-version';

/**
 * UC-77's exposure view on A-04 (task 67.6; FR-68; 182/49): every report still pinned to a version older than the newest
 * registered, by version and by organization — counts only, never a value. **Read on request**, because each read
 * crosses every organization through the logged door and leaves a row in the support access log. The section makes that
 * read and picks the arm; the two tables and the empty state draw what it read.
 */
export function ExposureRegion() {
  const t = useTranslations(EXPOSURE_MESSAGES);
  const [asked, setAsked] = useState(false);
  const query = useQuery({ ...taxonomyExposureQuery(), enabled: asked });

  return (
    <ScreenCard id="taxonomy-exposure" title={t('title')} description={t('lede')}>
      {!asked ? (
        <ScreenCardBody>
          <div>
            <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={() => setAsked(true)}>
              {t('read')}
            </Button>
          </div>
        </ScreenCardBody>
      ) : (
        <TaxonomyReadArms
          Frame={ScreenCardBody}
          query={query}
          ready={(exposure) =>
            exposure.versions.length === 0 ? (
              <ScreenCardBody>
                <ExposureNone exposure={exposure} />
              </ScreenCardBody>
            ) : (
              <>
                <ScreenCardTable>
                  <ExposureByVersion exposure={exposure} />
                </ScreenCardTable>
                <ScreenCardTable>
                  <ExposureByOrganization exposure={exposure} />
                </ScreenCardTable>
              </>
            )
          }
        />
      )}
    </ScreenCard>
  );
}
