'use client';

import { RELATIONSHIP_STATE, type MonitoringAccessEntry } from '@easyesg/contracts';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { entryFor } from '../../../tools/advisor-access';
import { useAccess } from '../../shared/access-context';
import { MonitorGone } from './monitor-gone';
import { MonitorReviewForm } from './monitor-review-form';
import { MonitorRevokeConfirmation } from './monitor-revoke-confirmation';

/**
 * *Monitoring access*'s two dialogues (task 246.2), each open while the address names it with the relationship
 * (`?panel=monitor-review|monitor-revoke&relationship=…`, UX-4). Each arm is **the entry the address names, in the state
 * its dialogue acts on** (`entryFor`), or the sentence saying it has moved on. The review is keyed on its opening, so
 * its form starts empty each time it opens — the advisor's dialogues' reason.
 */
export function MonitorDialogs({ entries }: { readonly entries: readonly MonitoringAccessEntry[] }) {
  const { panel, relationship } = useAccess();
  const opening = panel === ACCESS_PANEL.MONITOR_REVIEW ? `open:${relationship ?? ''}` : 'closed';
  const pending = entryFor({ entries, relationshipId: relationship, state: RELATIONSHIP_STATE.PENDING });
  const active = entryFor({ entries, relationshipId: relationship, state: RELATIONSHIP_STATE.ACTIVE });

  return (
    <>
      {pending === null ? (
        <MonitorGone panel={ACCESS_PANEL.MONITOR_REVIEW} />
      ) : (
        <MonitorReviewForm key={opening} entry={pending} />
      )}
      {active === null ? (
        <MonitorGone panel={ACCESS_PANEL.MONITOR_REVOKE} />
      ) : (
        <MonitorRevokeConfirmation entry={active} />
      )}
    </>
  );
}
