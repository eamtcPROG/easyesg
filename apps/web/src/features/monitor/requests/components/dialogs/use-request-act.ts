'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useState, useTransition } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import { failureNotice, successNotice, type Notice, type NoticeCopy } from '@/lib/notice';
import { useRequestPanel } from '../shared/use-request-panel';

/**
 * How every S-46 dialogue settles an answer (task 247.2), S-16's rule: **a done act closes the dialogue and is reported
 * above the list** (`onDone`); a refusal is the api's, said as received above the form it refused (`failure`), the
 * dialogue left open. One value for the refusal, cleared as the next attempt starts.
 */
export function useRequestAct(onDone: (notice: Notice) => void): {
  readonly pending: boolean;
  readonly failure: Notice | null;
  readonly act: (input: { readonly action: () => Promise<ApiOutcome<null>>; readonly done: NoticeCopy }) => void;
} {
  const tCommon = useTranslations('identity');
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<Notice | null>(null);
  const { closePanel } = useRequestPanel();

  const act = useCallback(
    ({ action, done }: { readonly action: () => Promise<ApiOutcome<null>>; readonly done: NoticeCopy }) => {
      setFailure(null);
      startTransition(async () => {
        const outcome = await answerOrUnreachable(action());
        if (outcome.status === API_OUTCOME.Ok) {
          onDone(successNotice({ copy: done }));
          closePanel();
          return;
        }
        setFailure(
          failureNotice({
            outcome,
            unreachable: { title: tCommon('unreachable.title'), body: tCommon('unreachable.body') },
          }),
        );
      });
    },
    [closePanel, onDone, tCommon],
  );

  return { pending, failure, act };
}
