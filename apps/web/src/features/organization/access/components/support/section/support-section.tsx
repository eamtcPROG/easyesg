import { ListCard, ListCardMessage } from '@easyesg/ui';
import { getNow } from 'next-intl/server';
import { readSupportAccessHistory } from '@/server/data/support-access';
import { TENANT_READ } from '@/server/data/tenant-read';
import { BesideAside } from '@/shared/beside-aside';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { readSupportAccessView } from '../../../tools/support-access-view';
import { AccessPolling } from '../../poll/access-polling';
import { AccessNotPermitted } from '../../states/access-not-permitted';
import { SupportAside } from '../aside/support-aside';
import { SupportList } from '../list/support-list';
import { NoSupportGrants } from '../states/no-support-grants';
import { SupportGrantsUnavailable } from '../states/support-grants-unavailable';

/**
 * S-16's *Support access* (tasks 238, 289; `design_spec.md` S-16's region; FR-79 behaviour 6 as amended) — every grant
 * the organization gave EasyESG support, an operator's request it answered and a grant it gave with its own request to
 * support, newest first, each with every read made under it. Every kind of organization has it: a firm and a monitoring
 * organization write to support too.
 *
 * **No provider, and no dialogue**: its one act is ending a running grant, whose control answers for itself.
 */
export async function SupportSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const view = readSupportAccessView(await searchParams);
  const [read, now] = await Promise.all([readSupportAccessHistory(view), getNow()]);

  if (read.status === TENANT_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    return (
      <>
        <AccessPolling readFailed={false} />
        <AccessNotPermitted />
      </>
    );
  }

  return (
    <>
      <AccessPolling readFailed={read.status === TENANT_READ.UNREACHABLE} />
      <BesideAside aside={<SupportAside />}>
        {read.status === TENANT_READ.UNREACHABLE ? (
          <ListCard>
            <ListCardMessage>
              <SupportGrantsUnavailable />
            </ListCardMessage>
          </ListCard>
        ) : (
          <SupportList
            entries={read.page.items}
            total={read.page.total}
            view={view}
            now={now}
            firstUse={<NoSupportGrants />}
          />
        )}
      </BesideAside>
    </>
  );
}
