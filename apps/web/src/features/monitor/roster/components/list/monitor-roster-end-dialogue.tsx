'use client';

import type { ApiFailure } from '@easyesg/contracts';
import { Callout, ConsequenceDialogue } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useCallback, useTransition } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice } from '@/lib/notice';
import { endMonitorRelationshipAction } from '../../actions/actions';
import type { MonitorEnding } from '../../tools/monitor-roster';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';

/** The dialogue is closed, or open — with why the last confirmation failed, where it did. One value, not two. */
export type EndingState = { readonly open: false } | { readonly open: true; readonly failure: ApiFailure | null };

/**
 * UC-220's consequence dialogue (UX-70), for *end relationship* and *withdraw request* alike: the one act, named for what
 * it ends.
 *
 * **A refusal or a failure keeps the dialogue open with the api's words in it**, as S-40's does; a success closes it and
 * tells the list, which says what happened above it.
 */
export function MonitorRosterEndDialogue({
  state,
  ending,
  relationshipId,
  client,
  onStateChangeAction,
  onEndedAction,
}: {
  readonly state: EndingState;
  readonly ending: MonitorEnding;
  readonly relationshipId: string;
  readonly client: string;
  readonly onStateChangeAction: (next: EndingState) => void;
  readonly onEndedAction: (ended: { readonly ending: MonitorEnding; readonly client: string }) => void;
}) {
  const t = useTranslations(`${MONITOR_ROSTER_MESSAGES}.ending`);
  const [pending, startEnding] = useTransition();

  const confirm = useCallback(() => {
    startEnding(async () => {
      const outcome = await answerOrUnreachable(endMonitorRelationshipAction({ relationshipId }));
      if (outcome.status !== API_OUTCOME.Ok) {
        onStateChangeAction({ open: true, failure: outcome });
        return;
      }
      onStateChangeAction({ open: false });
      onEndedAction({ ending, client });
    });
  }, [client, ending, onEndedAction, onStateChangeAction, relationshipId]);

  const failed =
    state.open && state.failure !== null
      ? failureNotice({
          outcome: state.failure,
          unreachable: { title: t('unreachable.title'), body: t('unreachable.body') },
        })
      : null;

  return (
    <ConsequenceDialogue
      open={state.open}
      object={client}
      title={t(`${ending}.title`)}
      consequence={t(`${ending}.consequence`)}
      retained={t(`${ending}.retained`)}
      confirmLabel={t(`${ending}.confirm`)}
      cancelLabel={t('cancel')}
      busy={pending}
      failure={
        failed === null ? undefined : (
          <Callout intent={failed.intent} title={failed.title} action={failed.action}>
            {failed.body}
          </Callout>
        )
      }
      onConfirm={confirm}
      onCancel={() => onStateChangeAction({ open: false })}
    />
  );
}
