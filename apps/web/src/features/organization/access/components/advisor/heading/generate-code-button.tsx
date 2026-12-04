'use client';

import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { useAccess } from '../../shared/access-context';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/**
 * The region's own control (task 119.5): opens the access code's dialogue, which generates nothing until asked — a code
 * replaces the unused one, so opening the dialogue by mistake must not spend it.
 */
export function GenerateCodeButton() {
  const t = useTranslations(ADVISOR_ACCESS_MESSAGES);
  const { openAdvisor } = useAccess();
  return (
    <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={() => openAdvisor({ panel: ACCESS_PANEL.CODE })}>
      {t('generate')}
    </Button>
  );
}
