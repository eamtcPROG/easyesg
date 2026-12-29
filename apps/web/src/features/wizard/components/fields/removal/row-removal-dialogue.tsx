'use client';

import type { DisclosureValueResponse, RemoveDisclosureRowResponse } from '@easyesg/contracts';
import { Callout, ConsequenceDialogue } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { useRouter } from '@/i18n/navigation';
import { failureNotice } from '@/lib/notice';
import { removeRowAction } from '../../../actions/actions';
import type { ListRow } from '../../../tools/list-row';
import type { AskedRow } from '../../../tools/list-rows-state';
import { removedRowOf } from '../../../tools/row-removal';
import { useActAfterAnswers } from '../../shared/use-act-after-answers';
import { GROUP_MESSAGES } from '../shared/step-messages';
import { isFromRecord, removalKindOf } from './removal-kind';

/**
 * What goes with a row, said before it does (task 313; UX-70), and the removal itself. A site's answers on B5 go with it,
 * which nothing on B1 shows, so the sentence names both steps.
 *
 * **It waits for what the step holds unsent** (`useActAfterAnswers`): an answer about the row still on its way would make
 * it again. **A refusal keeps the dialogue open in the api's words** — a site that still holds invoice lines is one — and
 * the step is read again only once the row is gone, so an unreachable server costs the reader nothing they typed.
 */
export function RowRemovalDialogue({
  reportId,
  asked: { row, name },
  onRemoved,
  onKeep,
}: {
  readonly reportId: string;
  readonly asked: AskedRow;
  readonly onRemoved: (row: ListRow, cleared: readonly DisclosureValueResponse[]) => void;
  readonly onKeep: () => void;
}) {
  const t = useTranslations(GROUP_MESSAGES);
  const router = useRouter();
  const kind = removalKindOf(row.axis);

  const act = useCallback(
    () => answerOrUnreachable(removeRowAction({ reportId, row: removedRowOf(row) })),
    [reportId, row],
  );
  const onDone = useCallback(
    ({ stored, recomputed }: RemoveDisclosureRowResponse) => {
      onRemoved(row, [...stored, ...recomputed]);
      router.refresh();
    },
    [onRemoved, row, router],
  );
  const { busy, failure, ask } = useActAfterAnswers({ act, onDone });

  const failed =
    failure === null
      ? null
      : failureNotice({
          outcome: failure,
          unreachable: { title: t('removal.unreachable.title'), body: t('removal.unreachable.body') },
        });

  return (
    <ConsequenceDialogue
      open
      object={name.lang === null ? name.text : <span lang={name.lang}>{name.text}</span>}
      title={t(`removal.${kind}.title`)}
      consequence={t(`removal.${kind}.consequence`)}
      retained={isFromRecord(kind) ? t('removal.retained') : undefined}
      confirmLabel={t(`removal.${kind}.confirm`)}
      cancelLabel={t(`removal.${kind}.cancel`)}
      busy={busy}
      failure={
        failed === null ? undefined : (
          <Callout intent={failed.intent} title={failed.title} action={failed.action}>
            {failed.body}
          </Callout>
        )
      }
      onConfirm={ask}
      onCancel={onKeep}
    />
  );
}
