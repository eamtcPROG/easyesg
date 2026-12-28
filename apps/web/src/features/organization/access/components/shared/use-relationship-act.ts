'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useTransition } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice, successNotice } from '@/lib/notice';
import type { AccessActionResult } from '../../actions/action-results';
import type { NoticeRegion } from '../../tools/access-state';
import { useAccess } from './access-context';

/**
 * How every dialogue about a relationship settles an answer — *Advisor access*'s (task 119) and, since task 246,
 * *Monitoring access*'s: **a done act closes the dialogue and is reported at its region's head** (`head`), above the
 * entry it moved; a refusal is the api's, rendered as received above the form it refused — the reminder's and the
 * client choice's rule. Reported first, then closed: closing clears only a notice of the dialogue's own region. **A
 * refusal said at the region's head closes the dialogue too** — a revocation's, whose consequence dialogue has no place
 * for one — or it would be said behind the thing the reader is looking at.
 *
 * **In `shared/` since task 246**, its second region: the two read it alike, each naming its own head.
 */
export function useRelationshipAct(input: { readonly head: NoticeRegion; readonly refusedIn: NoticeRegion }): {
  readonly pending: boolean;
  readonly act: (input: {
    readonly action: () => Promise<AccessActionResult>;
    readonly done: { readonly title: string; readonly body: string };
  }) => void;
} {
  const tCommon = useTranslations('identity');
  const [pending, startTransition] = useTransition();
  const { starting, report, closePanel } = useAccess();
  const { head, refusedIn } = input;

  const act = useCallback(
    ({ action, done }: { readonly action: () => Promise<AccessActionResult>; readonly done: { readonly title: string; readonly body: string } }) => {
      starting();
      startTransition(async () => {
        const result = await answerOrUnreachable(action());
        if (result.status === API_OUTCOME.Ok) {
          report({ region: head, ...successNotice({ copy: done }) });
          closePanel();
          return;
        }
        report({
          region: refusedIn,
          ...failureNotice({
            outcome: result,
            unreachable: { title: tCommon('unreachable.title'), body: tCommon('unreachable.body') },
          }),
        });
        if (refusedIn === head) closePanel();
      });
    },
    [closePanel, head, refusedIn, report, starting, tCommon],
  );

  return { pending, act };
}
