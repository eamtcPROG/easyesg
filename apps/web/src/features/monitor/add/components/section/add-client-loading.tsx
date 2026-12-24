import { Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { AddClientFrame } from '../frame/add-client-frame';
import { ADD_CLIENT_MESSAGES } from '../shared/add-client-messages';

/**
 * S-45's **loading — initial** (§8.1). **Its own because S-44's would draw otherwise**: `monitor/clients/loading.tsx`
 * wraps every route beneath it, and the roster's heading over this form is the trap `apps/web/CLAUDE.md` names for a
 * route under an index. The frame is the real one, so nothing moves.
 */
export async function AddClientLoading() {
  const t = await getTranslations(ADD_CLIENT_MESSAGES);
  return (
    <AddClientFrame>
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </Panel>
    </AddClientFrame>
  );
}
