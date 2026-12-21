'use client';

import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { useAccess } from '../../shared/access-context';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/** Opens the change of a running grant (task 119.4) — the firm's page alone: a monitoring organization's grant has none. */
export function ChangeAccessButton() {
  const t = useTranslations(`${ADVISOR_ACCESS_MESSAGES}.actions`);
  const { openAct } = useAccess();
  return (
    <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={() => openAct(ACCESS_PANEL.CHANGE)}>
      {t('change')}
    </Button>
  );
}
