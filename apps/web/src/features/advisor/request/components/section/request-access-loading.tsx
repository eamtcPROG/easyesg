import { Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { RequestAccessFrame } from '../frame/request-access-frame';
import { REQUEST_ACCESS_MESSAGES } from '../shared/request-access-messages';

/**
 * S-41's **loading — initial** (§8.1; task 118.1), while the client counter is read. **Its own because S-40's would draw
 * otherwise**: `clients/loading.tsx` wraps every route beneath it, and the roster's heading over this form is the trap
 * `apps/web/CLAUDE.md` names for a route under an index. The frame is the real one, so nothing moves.
 */
export async function RequestAccessLoading() {
  const t = await getTranslations(REQUEST_ACCESS_MESSAGES);
  return (
    <RequestAccessFrame>
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </Panel>
    </RequestAccessFrame>
  );
}
