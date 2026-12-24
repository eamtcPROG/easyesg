'use client';

import type { MonitoringAccessEntry } from '@easyesg/contracts';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { namingSubject } from '../../../tools/monitoring-access';
import { useAccess } from '../../shared/access-context';
import { MonitorGone } from './monitor-gone';
import { MonitorNameForm } from './monitor-name-form';
import { MonitorRevokeConfirmation } from './monitor-revoke-confirmation';
import { MonitorUnnameConfirmation } from './monitor-unname-confirmation';

/**
 * The acts on running access, over its page (tasks 246.2, 247.2, 289): the revocation, and a report named in answer to
 * one of its requests or no longer shared, each request named by the address
 * (`?panel=monitor-name|monitor-unname&request=…`). A request withdrawn since the page was read is said in one sentence;
 * the revocation needs no such arm, the page being of the access itself.
 */
export function MonitorActs({ entry }: { readonly entry: MonitoringAccessEntry }) {
  const { panel, request } = useAccess();
  const subject = namingSubject({ entry, requestId: request });

  return (
    <>
      <MonitorRevokeConfirmation entry={entry} />
      {subject === null ? (
        <>
          <MonitorGone panel={ACCESS_PANEL.MONITOR_NAME} />
          <MonitorGone panel={ACCESS_PANEL.MONITOR_UNNAME} />
        </>
      ) : (
        <>
          <MonitorNameForm
            key={panel === ACCESS_PANEL.MONITOR_NAME ? `open:${request ?? ''}` : 'closed'}
            subject={subject}
          />
          <MonitorUnnameConfirmation subject={subject} />
        </>
      )}
    </>
  );
}
