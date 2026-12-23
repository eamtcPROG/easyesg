'use client';

import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { Download } from 'lucide-react';
import type { ReactNode } from 'react';
import type { WorkbookExport } from './use-workbook-export';

/**
 * The toolbar's *Export to Excel*: it waits while the file is written, and `WorkbookExportNotice` says what came of
 * it.
 *
 * In `shared/` because the advisor's board and the monitor's two lists each write a workbook.
 */
export function WorkbookExportButton({
  workbook,
  children,
}: {
  readonly workbook: WorkbookExport;
  readonly children: ReactNode;
}) {
  return (
    <Button variant={BUTTON_VARIANT.SECONDARY} busy={workbook.pending} onClick={workbook.run}>
      <Download aria-hidden="true" />
      {children}
    </Button>
  );
}
