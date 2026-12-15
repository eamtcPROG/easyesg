'use client';

import { BUTTON_VARIANT, Button, OverflowMenu } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { useAccess } from '../../shared/access-context';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/**
 * What one report request offers (task 247.2): **awaiting an answer, it asks for one**, so it carries a button that names
 * a report; **answered, it has two verbs** — another report named, or the sharing ended — in a ⋯ named for the request,
 * the ending destructive. Each opens its dialogue by the address, the request named (`access-panel.ts`).
 */
export function MonitorRequestActions({
  requestId,
  named,
  label,
}: {
  readonly requestId: string;
  readonly named: boolean;
  readonly label: string;
}) {
  const t = useTranslations(`${MONITOR_ACCESS_MESSAGES}.requests`);
  const { openNaming } = useAccess();

  if (!named) {
    return (
      <div>
        <Button
          type="button"
          variant={BUTTON_VARIANT.SECONDARY}
          onClick={() => openNaming({ panel: ACCESS_PANEL.MONITOR_NAME, request: requestId })}
        >
          {t('name')}
        </Button>
      </div>
    );
  }

  return (
    <div>
      <OverflowMenu
        label={label}
        items={[
          {
            key: ACCESS_PANEL.MONITOR_NAME,
            label: t('rename'),
            onSelect: () => openNaming({ panel: ACCESS_PANEL.MONITOR_NAME, request: requestId }),
          },
          {
            key: ACCESS_PANEL.MONITOR_UNNAME,
            label: t('unname'),
            onSelect: () => openNaming({ panel: ACCESS_PANEL.MONITOR_UNNAME, request: requestId }),
            destructive: true,
          },
        ]}
      />
    </div>
  );
}
