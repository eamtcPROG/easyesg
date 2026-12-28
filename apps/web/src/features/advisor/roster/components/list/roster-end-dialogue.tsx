'use client';

import type { ApiFailure } from '@easyesg/contracts';
import { Callout, ConsequenceDialogue } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useCallback, useTransition } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice } from '@/lib/notice';
import { endEngagementAction } from '../../actions/actions';
import type { RosterEnding } from '../../tools/roster';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';

/** The dialogue is closed, or open — with why the last confirmation failed, where it did. One value, not two. */
export type EndingState = { readonly open: false } | { readonly open: true; readonly failure: ApiFailure | null };

/**
 * UC-200's consequence dialogue (UX-70), for *end engagement* and *withdraw request* alike: the one act, named for what
 * it ends (FR-194 beh. 4).
 *
 * **A refusal or a failure keeps the dialogue open with the api's words in it**, as the report deletion does; a success
 * closes it and tells the list, which says what happened above it. **The row holds whether it is open**, since the
 * control that opens it is the row's.
 */
export function RosterEndDialogue({
  state,
  ending,
  relationshipId,
  client,
  onStateChangeAction,
  onEndedAction,
}: {
  readonly state: EndingState;
  readonly ending: RosterEnding;
  readonly relationshipId: string;
  readonly client: string;
  readonly onStateChangeAction: (next: EndingState) => void;
  readonly onEndedAction: (ended: { readonly ending: RosterEnding; readonly client: string }) => void;
}) {
  const t = useTranslations(`${ROSTER_MESSAGES}.ending`);
  const [pending, startEnding] = useTransition();

  const confirm = useCallback(() => {
    startEnding(async () => {
      const outcome = await answerOrUnreachable(endEngagementAction({ relationshipId }));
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
