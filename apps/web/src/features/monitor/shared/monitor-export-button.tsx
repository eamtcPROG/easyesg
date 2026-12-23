'use client';

import { useTranslations } from 'next-intl';
import type { WorkbookExport } from '@/shared/use-workbook-export';
import { WorkbookExportButton } from '@/shared/workbook-export-button';
import { MONITOR_EXPORT_MESSAGES } from './monitor-export-messages';

/**
 * *Export to Excel* in S-47's and S-48's toolbars (tasks 250.3, 293), in the words both say. In `monitor/shared/`
 * because both toolbars draw it.
 */
export function MonitorExportButton({ workbook }: { readonly workbook: WorkbookExport }) {
  const t = useTranslations(MONITOR_EXPORT_MESSAGES);
  return <WorkbookExportButton workbook={workbook}>{t('action')}</WorkbookExportButton>;
}
