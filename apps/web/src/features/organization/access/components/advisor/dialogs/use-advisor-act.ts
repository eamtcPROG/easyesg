'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useTransition } from 'react';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice, successNotice } from '@/lib/notice';
import type { AccessActionResult } from '../../../actions/action-results';
import { NOTICE_REGION, type NoticeRegion } from '../../../tools/access-state';
import { useAccess } from '../../shared/access-context';

/**
 * How every *Advisor access* dialogue settles an answer (task 119): **a done act closes the dialogue and is reported at
 * the region's head**, above the entry it moved; a refusal is the api's, rendered as received above the form it
 * refused — the reminder's and the client choice's rule. Reported first, then closed: closing clears only a notice of
 * the dialogue's own region. **A refusal said at the region's head closes the dialogue too** — the revocation's, whose
 * consequence dialogue has no place for one — or it would be said behind the thing the reader is looking at.
 */
export function useAdvisorAct(refusedIn: NoticeRegion): {
  readonly pending: boolean;
  readonly act: (input: {
    readonly action: () => Promise<AccessActionResult>;
    readonly done: { readonly title: string; readonly body: string };
  }) => void;
} {
  const tCommon = useTranslations('identity');
  const [pending, startTransition] = useTransition();
  const { starting, report, closePanel } = useAccess();

  const act = useCallback(
    ({ action, done }: { readonly action: () => Promise<AccessActionResult>; readonly done: { readonly title: string; readonly body: string } }) => {
      starting();
      startTransition(async () => {
        const result = await action();
        if (result.status === API_OUTCOME.Ok) {
          report({ region: NOTICE_REGION.ADVISOR, ...successNotice({ copy: done }) });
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
        if (refusedIn === NOTICE_REGION.ADVISOR) closePanel();
      });
    },
    [closePanel, refusedIn, report, starting, tCommon],
  );

  return { pending, act };
}
