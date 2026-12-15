'use client';

import { ConsequenceDialogue } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from '@/i18n/navigation';
import { hasUnsynced, unsyncedCount } from '../../tools/autosave-state';
import { useAutosaveNow, useAutosaveSelector } from '../providers/autosave-context';
import { useWhenSessionHeld } from '../providers/use-when-session-held';
import { WIZARD_MESSAGES } from './wizard-messages';

/**
 * Leaving the step for somewhere else in the app — the reports list, or since task 43.2 the report's preview — with
 * UX-37's question first where answers are not yet sent: they stay on this device, and appear nowhere else, the preview
 * included, until they are (task 35.2). **A hook since task 43.2**, when the bar's ⋯ at `compact` needed to leave for
 * the preview by the same rule as the bar's own links, which `ExitLink` had held alone.
 *
 * `leave` goes at once where nothing is unsent, and asks where something is; `guard` is the dialogue that asks, drawn
 * by whoever calls the hook. **The question lasts only while something is at stake**: an answer in flight at the press
 * is unsent, and once the queue drains the reader goes where they asked. Until task 43.2 the dialogue stayed open
 * over *0 changes have not been sent yet*, found by S-10's journey leaving B1 as its record values were sent.
 *
 * **The queue is read at the press, and followed only while the dialogue asks** (task 276.2): a caller with nothing to
 * ask — a finding's link, the bar — is not drawn again for an answer on its way out.
 *
 * **In `shared/` since task 210**, when S-08's finding link became its second region: a finding on the entity's IDNO
 * leaves the wizard for S-13's record by the same rule (FR-42 behaviour 6). The bar's exit and ⋯ are the first.
 */
export function useLeaveGuard(): { readonly leave: (href: string) => void; readonly guard: ReactNode } {
  const t = useTranslations(WIZARD_MESSAGES);
  const router = useRouter();
  const queueNow = useAutosaveNow();
  const whenSessionHeld = useWhenSessionHeld();
  // Where the reader asked to go, while the dialogue asks them; `null` while it is not open.
  const [asked, setAsked] = useState<string | null>(null);
  const unsent = useAutosaveSelector((queue) => (asked === null ? 0 : unsyncedCount(queue)));

  const leave = (href: string) =>
    whenSessionHeld(() => {
      if (hasUnsynced(queueNow())) setAsked(href);
      else router.push(href);
    });

  // Nothing unsent any more while the question was open: go, rather than ask about nothing.
  useEffect(() => {
    if (asked !== null && unsent === 0) router.push(asked);
  }, [asked, unsent, router]);

  const guard = (
    <ConsequenceDialogue
      open={unsent > 0}
      title={t('leave.title')}
      object={t('leave.object', { count: unsent })}
      consequence={t('leave.consequence')}
      retained={t('leave.retained')}
      confirmLabel={t('leave.confirm')}
      cancelLabel={t('leave.cancel')}
      onConfirm={() => {
        setAsked(null);
        if (asked !== null) router.push(asked);
      }}
      onCancel={() => setAsked(null)}
    />
  );

  return { leave, guard };
}
