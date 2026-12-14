'use client';

import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useOrganizationSwitch } from '@/features/organization/switcher/components/organization-switch-provider';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';
import styles from '../shared/monitor-progress.module.css';

/**
 * A row's *Open the report* (FR-225; `design_spec.md` S-47): the switcher's own choice, as S-42's *enter* — the officer's
 * entry lands on the client's named report, or its reports where it names several (`architecture.md` §12.5.6's task-248
 * row (4)). A refusal is the switcher's notice below the band.
 */
export function MonitorProgressOpen({
  clientOrganizationId,
  client,
}: {
  readonly clientOrganizationId: string;
  readonly client: string;
}) {
  const t = useTranslations(MONITOR_PROGRESS_MESSAGES);
  const { choose, pendingOrganizationId } = useOrganizationSwitch();

  return (
    <div className={styles.actions}>
      <Button
        variant={BUTTON_VARIANT.SECONDARY}
        aria-label={t('openNamed', { client })}
        busy={pendingOrganizationId === clientOrganizationId}
        onClick={() => choose(clientOrganizationId)}
      >
        {t('open')}
      </Button>
    </div>
  );
}
