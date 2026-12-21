'use client';

import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { useAccess } from '../../shared/access-context';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/**
 * Opens the access code's dialogue (task 119.5), which generates nothing until asked — a code replaces the unused one,
 * so opening the dialogue by mistake must not spend it. In the side card, or in the first-use state while the list is
 * empty; never in both.
 */
export function GenerateCodeButton() {
  const t = useTranslations(ADVISOR_ACCESS_MESSAGES);
  const { openAct } = useAccess();
  return (
    <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={() => openAct(ACCESS_PANEL.CODE)}>
      {t('generate')}
    </Button>
  );
}
