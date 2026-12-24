import { readAccessRequests } from '@/server/data/access-requests';
import type { AccessTab } from '../../tools/access-tabs';
import { waitingRequests } from '../../tools/waiting-requests';
import { AccessTabs } from './access-tabs';

/** S-16's tabs with how many requests wait behind each — the read behind its own boundary, so the row does not wait. */
export async function CountedAccessTabs({ tabs }: { readonly tabs: readonly AccessTab[] }) {
  return <AccessTabs tabs={tabs} waiting={waitingRequests(await readAccessRequests())} />;
}
