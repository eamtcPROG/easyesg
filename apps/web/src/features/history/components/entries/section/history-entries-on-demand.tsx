'use client';

import type { ComponentProps } from 'react';
import { PART_STANDING, onDemandPart } from '@/client/on-demand/on-demand-part';
import { useOnDemandPart } from '@/client/on-demand/use-on-demand-part';
import { HistoryLoading } from '../states/history-loading';
import { HistoryUnreachable } from '../states/history-unreachable';
import type { HistoryEntries } from './history-entries';

const historyEntries = onDemandPart(() => import('./history-entries'));

/**
 * S-12's entries, fetched when the panel is first opened (task 276.1; `architecture.md` §12.5.6's task-276 row (1)):
 * the paged read and the list are on every screen that offers a history and drawn on none until a press. **In the
 * panel's own arms** — still loading, or could not be loaded with another try — since to the reader it is one wait for
 * one history, whichever half of it is on its way.
 */
export function HistoryEntriesOnDemand(props: ComponentProps<typeof HistoryEntries>) {
  const entries = useOnDemandPart({ part: historyEntries, wanted: true });
  if (entries.standing === PART_STANDING.HELD) return <entries.part.HistoryEntries {...props} />;
  if (entries.standing === PART_STANDING.FAILED && !entries.retrying) {
    return <HistoryUnreachable onRetry={historyEntries.ask} />;
  }
  return <HistoryLoading />;
}
