'use client';

import { RELATIONSHIP_STATE, type MonitoringAccessEntry } from '@easyesg/contracts';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { entryFor } from '../../../tools/advisor-access';
import { useAccess } from '../../shared/access-context';
import { MonitorGone } from './monitor-gone';
import { MonitorReviewForm } from './monitor-review-form';

/**
 * The dialogue over *Monitoring* (task 246.2; the grant's own acts over its page since task 289): a request's review,
 * open while the address names it with the relationship (`?panel=monitor-review&relationship=…`, UX-4) — of the entry it
 * names while that still waits, or the sentence saying it has moved on. Keyed on its opening, so its form starts empty
 * each time it opens — the advisor's dialogues' reason.
 */
export function MonitorDialogs({ entries }: { readonly entries: readonly MonitoringAccessEntry[] }) {
  const { panel, relationship } = useAccess();
  const pending = entryFor({ entries, relationshipId: relationship, state: RELATIONSHIP_STATE.PENDING });
  if (pending === null) return <MonitorGone panel={ACCESS_PANEL.MONITOR_REVIEW} />;

  const opening = panel === ACCESS_PANEL.MONITOR_REVIEW ? `open:${relationship ?? ''}` : 'closed';
  return <MonitorReviewForm key={opening} entry={pending} />;
}
