'use client';

import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { useRouter } from '@/i18n/navigation';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice, type Notice } from '@/lib/notice';
import { RecordNotice } from '@/shared/record-notice';
import { chooseOrganizationAction } from '../actions/actions';
import { CHOICE_MESSAGES } from './choice-messages';

/**
 * S-37's way to ask the client again (task 267; `design_spec.md` S-37; §12.5.6's task-267 row (6)): the firm the
 * reader administers is chosen, then S-41 opens for it. **Not a link**, because S-41 acts for the firm and a refused
 * session acts for no organization until it chooses one — a link would be refused straight back here.
 *
 * It is S-37's own choice, `chooseOrganizationAction` with S-41 as the way on, so a refusal of the switch is shown as
 * the list shows one.
 */
export function AskAgain({ organizationId, returnTo }: { readonly organizationId: string; readonly returnTo: string }) {
  const t = useTranslations(CHOICE_MESSAGES);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [refusal, setRefusal] = useState<Notice | null>(null);

  const ask = () => {
    setRefusal(null);
    startTransition(async () => {
      const failure = await answerOrUnreachable(chooseOrganizationAction({ organizationId, returnTo }));
      // A success leaves by the action's redirect and never reaches this line (`OrganizationChoices` says why).
      if (failure === undefined) return;
      setRefusal(
        failureNotice({
          outcome: failure,
          unreachable: { title: t('unreachable.title'), body: t('unreachable.body') },
        }),
      );
      // Read again after an answer alone: with no connection a refresh is a page load, which would lose this screen.
      if (failure.status !== API_OUTCOME.Unreachable) router.refresh();
    });
  };

  return (
    <>
      <RecordNotice notice={refusal} />
      <Button type="button" variant={BUTTON_VARIANT.SECONDARY} disabled={pending} onClick={ask}>
        {t('askAgain')}
      </Button>
    </>
  );
}
