'use client';

import { RELATIONSHIP_STATE, type RelationshipState } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, OverflowMenu } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { useAccess } from '../../shared/access-context';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/**
 * What can be done to one monitoring organization's entry (task 246.2): **a waiting request asks for an answer**, so it
 * carries a button; **granted access has one verb**, the revocation, the destructive item of a ⋯ named for the
 * organization, as the advisor's grant is drawn — there is no change act (`architecture.md` §12.5.6's task-246 row (3));
 * a decline carries nothing. Each opens its dialogue by the address, the relationship named (`access-panel.ts`).
 */
export function MonitorEntryActions({
  id,
  state,
  monitorName,
}: {
  readonly id: string;
  readonly state: RelationshipState;
  readonly monitorName: string;
}) {
  const t = useTranslations(`${MONITOR_ACCESS_MESSAGES}.actions`);
  const { openMonitor } = useAccess();

  if (state === RELATIONSHIP_STATE.PENDING) {
    return (
      <div>
        <Button
          type="button"
          variant={BUTTON_VARIANT.SECONDARY}
          onClick={() => openMonitor({ panel: ACCESS_PANEL.MONITOR_REVIEW, relationship: id })}
        >
          {t('review')}
        </Button>
      </div>
    );
  }
  if (state !== RELATIONSHIP_STATE.ACTIVE) return null;

  return (
    <div>
      <OverflowMenu
        label={t('menu', { monitor: monitorName })}
        items={[
          {
            key: 'revoke',
            label: t('revoke'),
            onSelect: () => openMonitor({ panel: ACCESS_PANEL.MONITOR_REVOKE, relationship: id }),
            destructive: true,
          },
        ]}
      />
    </div>
  );
}
