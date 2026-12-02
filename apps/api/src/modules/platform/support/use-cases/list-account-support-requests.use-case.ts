import { requestTitle } from '../domain/request-title';
import type { SupportRequestStore } from '../interfaces/support-request-store.interface';
import type { AccountSupportRequests } from '../models/support-request-status.model';

/** How many of an account's requests its list carries (task 239; §12.5.6's task-239 row (4)). */
export const ACCOUNT_SUPPORT_REQUESTS_LISTED = 50;

/**
 * A member's *Your earlier requests* on S-34 (task 239; `architecture.md` §12.5.6's task-239 row (4)): the requests
 * their account sent and the 24 months keep, whatever organization each was sent for, newest first, each titled by its
 * question's first line — and how many there are.
 */
export class ListAccountSupportRequests {
  constructor(private readonly store: Pick<SupportRequestStore, 'ofAccount'>) {}

  async execute(query: { readonly accountId: string }): Promise<AccountSupportRequests> {
    const { total, requests } = await this.store.ofAccount({
      accountId: query.accountId,
      limit: ACCOUNT_SUPPORT_REQUESTS_LISTED,
    });
    return {
      total,
      requests: requests.map(({ question, ...standing }) => ({ ...standing, title: requestTitle(question) })),
    };
  }
}
