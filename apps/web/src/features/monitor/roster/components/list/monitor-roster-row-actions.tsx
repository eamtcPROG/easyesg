'use client';

import type { AccountMembership, ApiFailure, MonitorRelationship } from '@easyesg/contracts';
import { Callout, ConsequenceDialogue, OverflowMenu } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useCallback, useState, useTransition } from 'react';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice } from '@/lib/notice';
import { endMonitorRelationshipAction } from '../../actions/actions';
import { monitorEnding, type MonitorEnding } from '../../tools/monitor-roster';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';
import styles from '../shared/monitor-roster.module.css';

/** The dialogue is closed, or open — with why the last confirmation failed, where it did. One value, not two. */
type EndingState = { readonly open: false } | { readonly open: true; readonly failure: ApiFailure | null };

/**
 * A roster row's end (task 245.3; `design_spec.md` S-44): the ⋯ holding UC-220's one act — *end relationship* on an
 * active entry, *withdraw request* on a pending one, waiting or not — behind its consequence dialogue (UX-70). Drawn in
 * the Administrator's list alone; a record offers nothing and draws nothing.
 *
 * **A refusal or a failure keeps the dialogue open with the api's words in it**, as S-40's does; a success closes it and
 * tells the list, which says what happened above it.
 */
export function MonitorRosterRowActions({
  entry,
  membership,
  onEndedAction,
}: {
  readonly entry: MonitorRelationship;
  readonly membership: AccountMembership | null;
  readonly onEndedAction: (ended: { readonly ending: MonitorEnding; readonly client: string }) => void;
}) {
  const t = useTranslations(MONITOR_ROSTER_MESSAGES);
  const [state, setState] = useState<EndingState>({ open: false });
  const [ending, startEnding] = useTransition();
  const act = monitorEnding({ entry, membership });
  const client = entry.clientName;

  const confirm = useCallback(() => {
    if (act === null) return;
    startEnding(async () => {
      const outcome = await endMonitorRelationshipAction({ relationshipId: entry.id });
      if (outcome.status === API_OUTCOME.Ok) {
        setState({ open: false });
        onEndedAction({ ending: act, client });
        return;
      }
      setState({ open: true, failure: outcome });
    });
  }, [act, client, entry.id, onEndedAction]);

  if (act === null) return null;

  const failed =
    state.open && state.failure !== null
      ? failureNotice({
          outcome: state.failure,
          unreachable: { title: t('ending.unreachable.title'), body: t('ending.unreachable.body') },
        })
      : null;

  return (
    <div className={styles.actions}>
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
      <ConsequenceDialogue
        open={state.open}
        object={client}
        title={t(`ending.${act}.title`)}
        consequence={t(`ending.${act}.consequence`)}
        retained={t(`ending.${act}.retained`)}
        confirmLabel={t(`ending.${act}.confirm`)}
        cancelLabel={t('ending.cancel')}
        busy={ending}
        failure={
          failed === null ? undefined : (
            <Callout intent={failed.intent} title={failed.title} action={failed.action}>
              {failed.body}
            </Callout>
          )
        }
        onConfirm={confirm}
        onCancel={() => setState({ open: false })}
      />
    </div>
  );
}
