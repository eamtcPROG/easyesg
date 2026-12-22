'use client';

import { OverflowMenu, RowActions } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { monitorAskAgainRoute } from '@/lib/routes';
import { MONITOR_ROW_ACT, type MonitorEnding, type MonitorRosterRow } from '../../tools/monitor-roster';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';
import { MonitorRosterEndDialogue, type EndingState } from './monitor-roster-end-dialogue';

/**
 * A roster row's ⋯ (tasks 245.3, 293; `design_spec.md` S-44), in the Administrator's list alone and holding the one act
 * its entry offers: *end relationship*, *withdraw request*, or *ask again* on a closed one — which leads to S-45 with the
 * company's name filled in, its administrator's address being typed again since the roster holds none.
 *
 * **A row that offers nothing keeps the ⋯'s place** (`RowActions`), so the column has one edge: a closed entry beside a
 * live one of the same company, where a new request would be refused.
 */
export function MonitorRosterRowActions({
  entry,
  onEndedAction,
}: {
  readonly entry: MonitorRosterRow;
  readonly onEndedAction: (ended: { readonly ending: MonitorEnding; readonly client: string }) => void;
}) {
  const t = useTranslations(MONITOR_ROSTER_MESSAGES);
  const router = useRouter();
  const [state, setState] = useState<EndingState>({ open: false });
  const { act, clientName: client } = entry;

  if (act === null) return <RowActions />;

  if (act === MONITOR_ROW_ACT.ASK_AGAIN) {
    return (
      <RowActions
        menu={
          <OverflowMenu
            label={t('menu', { client })}
            items={[{ key: act, label: t('askAgain'), onSelect: () => router.push(monitorAskAgainRoute(entry.id)) }]}
          />
        }
      />
    );
  }

  return (
    <>
      <RowActions
        menu={
          <OverflowMenu
            label={t('menu', { client })}
            items={[
              {
                key: act,
                label: t(`ending.${act}.item`),
                destructive: true,
                onSelect: () => setState({ open: true, failure: null }),
              },
            ]}
          />
        }
      />
      <MonitorRosterEndDialogue
        state={state}
        ending={act}
        relationshipId={entry.id}
        client={client}
        onStateChangeAction={setState}
        onEndedAction={onEndedAction}
      />
    </>
  );
}
