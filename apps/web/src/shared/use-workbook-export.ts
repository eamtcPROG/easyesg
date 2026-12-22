'use client';

import { useDismissible } from '@easyesg/ui';
import { useCallback, useState, useTransition } from 'react';
import type { ApiOutcome } from '@/lib/api-outcome';

/** An export under way or answered, as its button and its notice both read it. */
export interface WorkbookExport {
  readonly run: () => void;
  readonly pending: boolean;
  /** What came of the last press, while its notice stands. */
  readonly shown: ApiOutcome<null> | null;
  readonly dismiss: () => void;
}

/**
 * *Export to Excel* on S-42, S-47 and S-48 (tasks 118.4, 250.3, 293): a workbook the api writes on the request and the
 * browser saves, and what came of it — saved, or the api's refusal.
 *
 * **Held above the button and the notice, because they stand apart**: the button ends the toolbar and the notice goes
 * above the list, where it moves no control. **In `shared/`** because three screens of two features read it.
 */
export function useWorkbookExport(save: () => Promise<ApiOutcome<null>>): WorkbookExport {
  const [outcome, setOutcome] = useState<ApiOutcome<null> | null>(null);
  const [pending, startExport] = useTransition();
  const [shown, dismiss] = useDismissible(outcome);

  const run = useCallback(() => {
    setOutcome(null);
    startExport(async () => setOutcome(await save()));
  }, [save]);

  return { run, pending, shown, dismiss };
}
