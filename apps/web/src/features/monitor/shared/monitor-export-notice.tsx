'use client';

import { useTranslations } from 'next-intl';
import type { WorkbookExport } from '@/shared/use-workbook-export';
import { WorkbookExportNotice } from '@/shared/workbook-export-notice';
import { MONITOR_EXPORT_MESSAGES } from './monitor-export-messages';

/**
 * What came of S-47's or S-48's export (tasks 250.3, 293), above the list and in the words both say. In
 * `monitor/shared/` because both screens draw it.
 */
export function MonitorExportNotice({ workbook }: { readonly workbook: WorkbookExport }) {
  const t = useTranslations(MONITOR_EXPORT_MESSAGES);
  return (
    <WorkbookExportNotice
      workbook={workbook}
      ready={{ title: t('ready.title'), body: t('ready.body') }}
      unreachable={{ title: t('unreachable.title'), body: t('unreachable.body') }}
    />
  );
}
