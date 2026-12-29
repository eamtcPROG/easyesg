'use client';

import type { ReportScope } from '@easyesg/contracts';
import { useCallback } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { useRouter } from '@/i18n/navigation';
import { changeScopeAction } from '../../actions/actions';
import { useActAfterAnswers, type ActAfterAnswers } from './use-act-after-answers';

/**
 * Changing which modules a report carries (UC-192), after what the wizard holds unsent (task 301). The api judges an
 * answer by the scope it finds, so one still on its way is refused once the scope has moved: B1's basis for preparation,
 * which opening B1 saves, when the module is added; and the reader's last answer in C1 … C9 when it is removed.
 *
 * In `components/shared/` because the module list adds and the bar removes, by the one rule.
 */
export function useScopeChange({
  reportId,
  scope,
  landing,
}: {
  readonly reportId: string;
  readonly scope: ReportScope;
  /** Where the reader is taken once the report carries the new scope. */
  readonly landing: string;
}): ActAfterAnswers {
  const router = useRouter();
  const act = useCallback(() => answerOrUnreachable(changeScopeAction({ reportId, scope })), [reportId, scope]);
  const land = useCallback(() => router.push(landing), [router, landing]);
  return useActAfterAnswers({ act, onDone: land });
}
