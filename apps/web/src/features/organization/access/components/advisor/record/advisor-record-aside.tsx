'use client';

import { BUTTON_VARIANT, Button, RecordAside, RecordAsideSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { useAccess } from '../../shared/access-context';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/** Beside a firm's grant (task 289): that what its people change is kept under the firm's name, and the act that ends it. */
export function AdvisorRecordAside() {
  const t = useTranslations(ADVISOR_ACCESS_MESSAGES);
  const { openAct } = useAccess();

  return (
    <RecordAside>
      <RecordAsideSection id="advisor-changes" heading={t('record.changes.heading')}>
        <p>{t('record.changes.body')}</p>
      </RecordAsideSection>
      <RecordAsideSection
        id="advisor-revoke"
        heading={t('record.revoke.heading')}
        action={
          <Button
            type="button"
            variant={BUTTON_VARIANT.DESTRUCTIVE_OUTLINED}
            onClick={() => openAct(ACCESS_PANEL.REVOKE)}
          >
            {t('actions.revoke')}
          </Button>
        }
      >
        <p>{t('record.revoke.body')}</p>
      </RecordAsideSection>
    </RecordAside>
  );
}
