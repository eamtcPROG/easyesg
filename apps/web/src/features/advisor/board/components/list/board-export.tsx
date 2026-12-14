'use client';

import { Button, BUTTON_VARIANT, ExpiringCallout, useDismissible } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useCallback, useState, useTransition } from 'react';
import { saveBoard } from '@/client/client-board/save-board';
import type { ApiOutcome } from '@/lib/api-outcome';
import { noticeFromOutcome } from '@/lib/notice';
import { BOARD_MESSAGES } from '../shared/board-messages';
import styles from '../shared/board.module.css';

/**
 * S-42's *Export to Excel* (task 118.4; FR-201; UC-207): the board's seven columns as a workbook, written by the api on
 * the request and saved by the browser (`saveBoard`). **The control waits while the file is written and says what came
 * of it** — the workbook saved, or the api's refusal in its own words: the entitlement gate, or a client that could not
 * be read, which refuses the whole file so a board missing a client is never saved as complete.
 */
export function BoardExport() {
  const t = useTranslations(BOARD_MESSAGES);
  const tForms = useTranslations('forms');
  const [outcome, setOutcome] = useState<ApiOutcome<null> | null>(null);
  const [pending, startExport] = useTransition();
  const [shown, dismiss] = useDismissible(outcome);

  const run = useCallback(() => {
    setOutcome(null);
    startExport(async () => setOutcome(await saveBoard()));
  }, []);

  const notice =
    shown === null
      ? null
      : noticeFromOutcome({
          outcome: shown,
          success: { title: t('export.ready.title'), body: t('export.ready.body') },
          unreachable: { title: t('export.unreachable.title'), body: t('export.unreachable.body') },
        });

  return (
    <div className={styles.export}>
      <Button variant={BUTTON_VARIANT.SECONDARY} busy={pending} onClick={run} className={styles.toolbarButton}>
        {t('export.action')}
      </Button>
      {notice === null ? null : (
        <ExpiringCallout
          intent={notice.intent}
          title={notice.title}
          action={notice.action}
          dismissLabel={tForms('closeMessage')}
          onDismiss={dismiss}
        >
          {notice.body}
        </ExpiringCallout>
      )}
    </div>
  );
}
