'use client';

import type { ReportRequest } from '@easyesg/contracts';
import { OverflowMenu } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { REQUEST_PANEL } from '../../tools/report-requests';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';
import styles from '../shared/monitor-requests.module.css';
import { useRequestPanel } from '../shared/use-request-panel';

/**
 * A request row's ⋯ (task 247.2; `design_spec.md` §5.1's S-46 row): *change* and *withdraw*, the withdrawal destructive,
 * each opening its dialogue by the address with the request named. Every member's: the api refuses an officer a request
 * outside their assigned clients, which their list never shows.
 */
export function MonitorRequestRowActions({ request }: { readonly request: ReportRequest }) {
  const t = useTranslations(MONITOR_REQUESTS_MESSAGES);
  const { openPanel } = useRequestPanel();

  return (
    <div className={styles.actions}>
      <OverflowMenu
        label={t('menu', { client: request.clientName, year: String(request.fiscalYear) })}
        items={[
          {
            key: REQUEST_PANEL.CHANGE,
            label: t('change.item'),
            onSelect: () => openPanel({ panel: REQUEST_PANEL.CHANGE, request: request.id }),
          },
          {
            key: REQUEST_PANEL.WITHDRAW,
            label: t('withdraw.item'),
            destructive: true,
            onSelect: () => openPanel({ panel: REQUEST_PANEL.WITHDRAW, request: request.id }),
          },
        ]}
      />
    </div>
  );
}
