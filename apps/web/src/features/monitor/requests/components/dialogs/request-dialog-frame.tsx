'use client';

import { Callout, Dialog } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { Notice } from '@/lib/notice';
import type { RequestPanel } from '../../tools/report-requests';
import { useRequestPanel } from '../shared/use-request-panel';

/**
 * What S-46's form dialogues share and nothing an arm decides (task 247.2): open while the address names it, the close
 * control, and a refusal said above the form it refused — S-16's `AccessDialog`, for this screen's address. Not an
 * inventory addition: §11.5's `Dialog` is the component.
 */
export function RequestDialogFrame({
  panel,
  title,
  failure,
  footer,
  children,
}: {
  readonly panel: RequestPanel;
  readonly title: string;
  readonly failure: Notice | null;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
}) {
  const tDialog = useTranslations('chrome.dialog');
  const { panel: open, closePanel } = useRequestPanel();

  return (
    <Dialog open={open === panel} onClose={closePanel} title={title} closeLabel={tDialog('close')} footer={footer}>
      {failure === null ? null : (
        <Callout intent={failure.intent} title={failure.title} action={failure.action}>
          {failure.body}
        </Callout>
      )}
      {children}
    </Dialog>
  );
}
