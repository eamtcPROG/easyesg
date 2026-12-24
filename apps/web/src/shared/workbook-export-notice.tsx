'use client';

import { ExpiringCallout } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { noticeFromOutcome } from '@/lib/notice';
import type { WorkbookExport } from './use-workbook-export';

/** A notice's two parts, in the screen's own words. */
interface NoticeWords {
  readonly title: string;
  readonly body: string;
}

/**
 * What came of an export, above the list it was asked from: the file saved, the api's refusal in its own words, or that
 * no file was written. It leaves after a while, or when closed (`design_spec.md` §8.1).
 *
 * In `shared/` because the advisor's board and the monitor's two lists each write a workbook.
 */
export function WorkbookExportNotice({
  workbook,
  ready,
  unreachable,
}: {
  readonly workbook: WorkbookExport;
  readonly ready: NoticeWords;
  readonly unreachable: NoticeWords;
}) {
  const tForms = useTranslations('forms');
  if (workbook.shown === null) return null;

  const notice = noticeFromOutcome({ outcome: workbook.shown, success: ready, unreachable });
  return (
    <ExpiringCallout
      intent={notice.intent}
      title={notice.title}
      action={notice.action}
      dismissLabel={tForms('closeMessage')}
      onDismiss={workbook.dismiss}
    >
      {notice.body}
    </ExpiringCallout>
  );
}
