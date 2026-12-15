'use client';

import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useOrganizationSwitch } from '@/features/organization/switcher/components/organization-switch-provider';
import { BOARD_MESSAGES } from '../shared/board-messages';
import styles from '../shared/board.module.css';

/**
 * A board row's *enter* (UC-205; `design_spec.md` S-42): the switcher's own choice, as S-40's, landing on the client's
 * S-05 — the period's own report being a screen inside the client the reader is not yet in. A refusal is the switcher's
 * notice below the band.
 */
export function BoardRowEnter({ clientOrganizationId, client }: { readonly clientOrganizationId: string; readonly client: string }) {
  const t = useTranslations(BOARD_MESSAGES);
  const { choose, pendingOrganizationId } = useOrganizationSwitch();

  return (
    <div className={styles.actions}>
      <Button
        variant={BUTTON_VARIANT.SECONDARY}
        aria-label={t('enterNamed', { client })}
        busy={pendingOrganizationId === clientOrganizationId}
        onClick={() => choose(clientOrganizationId)}
      >
        {t('enter')}
      </Button>
    </div>
  );
}
