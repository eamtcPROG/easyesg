import 'server-only';
import type { OrganizationSupportAccess, OrganizationSupportAccessEntry } from '@easyesg/contracts';
import { API_OUTCOME, type ListResult } from '@/lib/api-outcome';
import { api } from '../api/api-client';

/**
 * Whether EasyESG support is asking to read the active organization's reports, or reading them now — the read
 * behind UX-124's banner across every signed-in screen (task 67.9; A-07's *organization's side*).
 *
 * **The API decides what each member is shown**: pending requests reach an Organization Administrator only, and
 * running access reaches every member. This tier passes the answer through and computes neither.
 *
 * **Every failure is `null`, and `null` draws nothing**, which is `readMemberships`' distinction for the band's
 * reason: a member of no organization (S-04) is refused with `membership-required`, S-35 is the screen where a
 * read has just failed, and a banner saying *we could not find out whether support is reading your data* would
 * be a claim this tier cannot stand behind. The cost is one render without a pending request, and the next
 * render asks again — a request waits 24 hours.
 */
export const readSupportAccess = async (): Promise<OrganizationSupportAccess | null> => {
  const outcome = await api.get<OrganizationSupportAccess>('/support-access');
  return outcome.status === API_OUTCOME.Ok ? outcome.value : null;
};

/**
 * S-16's *Support access* (task 238; FR-79 behaviour 6 as amended): one page of every grant the organization has
 * given, newest first, with every read made under each — an Organization Administrator's read, which the api refuses
 * anyone else. `null` where it could not be read, which is the region's partial state alone: the people above it do
 * not depend on it.
 */
export const readSupportAccessHistory = async (window: {
  readonly page: number;
  readonly pageSize: number;
}): Promise<ListResult<OrganizationSupportAccessEntry> | null> => {
  const outcome = await api.getList<OrganizationSupportAccessEntry>('/support-access/history', {
    page: window.page,
    onpage: window.pageSize,
  });
  return outcome.status === API_OUTCOME.Ok ? outcome.value : null;
};
