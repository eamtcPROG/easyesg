'use client';

import { useTranslations } from 'next-intl';
import { createContext, use, useCallback, useMemo, useTransition } from 'react';
import type { ReactNode } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { useRouter } from '@/i18n/navigation';
import { noticeFromOutcome } from '@/lib/notice';
import { ROUTES, withQuery } from '@/lib/routes';
import type { UsageRegion } from '@/lib/usage-region';
import type { AccessActionResult } from '../../actions/action-results';
import { accessRowKey, accessViewQuery, type AccessPage, type AccessRow, type AccessView } from '../../tools/access';
import { NOTICE_REGION } from '../../tools/access-state';
import type { FirmRegion } from '../../tools/firm-staff';
import { useAccess } from './access-context';
import { ACCESS_MESSAGES } from './access-messages';

/**
 * S-16's *People*, as its regions reach it: the page of rows, the view they are one page of, the seats, the firm half,
 * and the two things only a list does — move the view, and run an action a row owns.
 *
 * **Apart from `access-context.tsx` since task 289**, when *Advisors*, *Monitoring* and *Support access* became
 * addresses of their own: they hold a dialogue and a notice as *People* does and none of what is here, and one context
 * would have made each of them read a page of people to say nothing about it.
 *
 * **In `components/shared/` on its admission test**: the board, the invitation, the change of a role and the choice of
 * clients read it, four siblings.
 */
interface PeopleContextValue {
  readonly page: AccessPage;
  readonly view: AccessView;
  /**
   * The seat region (task 142), computed once by the section so the count beneath the table and
   * the invite dialogue's arm read one value. Server state like `page`, and held here for `page`'s
   * reason — the dialogue is reached through the provider, not handed props by the section.
   */
  readonly seats: UsageRegion;
  /**
   * An advisory firm's clients and its people's scopes (task 116.6), read by the section like `seats` and held here for
   * the same reason: the column, the row's action and the dialogue are each reached through the provider. Its
   * `not_firm` arm is every organization that reports for itself, for which none of the three draws anything.
   */
  readonly firm: FirmRegion;
  /**
   * The reader's own account — whose row says *you*, and the sender a reminder is from, so the list offers no *remind*
   * on it (§12.5.6's task-50.3 row (4)). `null` where no session could be read, which marks no row and offers the
   * reminder on none, as the reminder region itself does.
   */
  readonly selfAccountId: string | null;
  /** True while a navigation this list started is in flight. */
  readonly navigating: boolean;
  readonly setView: (next: Partial<AccessView>) => void;
  readonly perform: (input: {
    readonly row: AccessRow;
    readonly action: () => Promise<AccessActionResult>;
    readonly success: string;
  }) => void;
}

const PeopleContext = createContext<PeopleContextValue | null>(null);

/** The people, from anywhere inside their view; throwing outside it for `useAccess`' reason. */
export function usePeople(): PeopleContextValue {
  const value = use(PeopleContext);
  if (value === null) {
    throw new Error('usePeople must be used inside <PeopleProvider>');
  }
  return value;
}

export function PeopleProvider({
  page,
  view,
  seats,
  firm,
  selfAccountId,
  children,
}: Pick<PeopleContextValue, 'page' | 'view' | 'seats' | 'firm' | 'selfAccountId'> & { readonly children: ReactNode }) {
  const t = useTranslations(ACCESS_MESSAGES);
  const tCommon = useTranslations('identity');
  const router = useRouter();
  const { starting, report } = useAccess();
  const [navigating, startNavigation] = useTransition();
  const [, startAction] = useTransition();

  const setView = useCallback(
    (next: Partial<AccessView>) => {
      // Any change to the filter or the sort resets the page: staying on page 3 of a list that just
      // became one page long shows nothing and reads as "no matches", which is a different screen.
      const resetsPage = next.page === undefined;
      const query = accessViewQuery({ ...view, ...next, ...(resetsPage ? { page: 1 } : {}) });
      startNavigation(() => {
        router.push(withQuery(ROUTES.ORGANIZATION_USERS, query));
      });
    },
    [router, view],
  );

  const perform = useCallback<PeopleContextValue['perform']>(
    ({ row, action, success }) => {
      starting(accessRowKey(row));
      startAction(async () => {
        const outcome = await answerOrUnreachable(action());
        report({
          // The outcome-to-notice rule is `@/lib/notice`'s, not this screen's — S-28 had grown a
          // second copy of it, and the two had already drifted. What stays here is what only this
          // screen can decide: the copy, and whether a refusal owns a "what now" of its own. It
          // does — "or reload the page" is a step the API's `detail` cannot know about, which is
          // the narrow case the slot exists for.
          region: NOTICE_REGION.LIST,
          ...noticeFromOutcome({
            outcome,
            success: { title: success, body: t('notice.body') },
            unreachable: { title: tCommon('unreachable.title'), body: tCommon('unreachable.body') },
            successAction: t('notice.action'),
            failureAction: t('notice.failedAction'),
          }),
        });
      });
    },
    [report, starting, t, tCommon],
  );

  const value = useMemo<PeopleContextValue>(
    () => ({ page, view, seats, firm, selfAccountId, navigating, setView, perform }),
    [page, view, seats, firm, selfAccountId, navigating, setView, perform],
  );

  return <PeopleContext.Provider value={value}>{children}</PeopleContext.Provider>;
}
