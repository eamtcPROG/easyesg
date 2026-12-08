'use client';

import { Button, BUTTON_VARIANT, ExpiringCallout, useDismissible } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useCallback, useState, useTransition } from 'react';
import { saveWorkbook } from '@/client/workbook-download/save-workbook';
import type { ApiOutcome } from '@/lib/api-outcome';
import { noticeFromOutcome } from '@/lib/notice';
import styles from './workbook-export.module.css';

/** The words both exports say, the same on S-47 and S-48. */
const WORKBOOK_EXPORT_MESSAGES = 'monitor.export' as const;

/**
 * *Export to Excel* on S-47 and S-48 (task 250.3; FR-227): the screen's rows as a workbook the api writes on the request
 * and the browser saves (`saveWorkbook`), S-42's `BoardExport` with the address its caller names. **The control waits
 * while the file is written and says what came of it** — saved, or the api's refusal in its own words. Here because both
 * screens read it, and nothing else of either.
 */
export function WorkbookExport({ path, fallbackName }: { readonly path: string; readonly fallbackName: string }) {
  const t = useTranslations(WORKBOOK_EXPORT_MESSAGES);
  const tForms = useTranslations('forms');
  const [outcome, setOutcome] = useState<ApiOutcome<null> | null>(null);
  const [pending, startExport] = useTransition();
  const [shown, dismiss] = useDismissible(outcome);

  const run = useCallback(() => {
    setOutcome(null);
    startExport(async () => setOutcome(await saveWorkbook({ path, fallbackName })));
  }, [path, fallbackName]);

  const notice =
    shown === null
      ? null
      : noticeFromOutcome({
          outcome: shown,
          success: { title: t('ready.title'), body: t('ready.body') },
          unreachable: { title: t('unreachable.title'), body: t('unreachable.body') },
        });

  return (
    <div className={styles.export}>
      <Button variant={BUTTON_VARIANT.SECONDARY} busy={pending} onClick={run} className={styles.button}>
        {t('action')}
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
