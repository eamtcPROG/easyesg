import { requestTitle } from '../domain/request-title';
import type { SupportRequestStore } from '../interfaces/support-request-store.interface';
import type { SupportRequestConsolePage, SupportRequestStatus } from '../models/support-request-status.model';

/**
 * A-22's page (task 239; `architecture.md` §12.5.6's task-239 row (5)): every request on record, newest first, filtered by
 * status where one is asked, each titled as its sender's list titles it. The question itself stays in support's mailbox.
 */
export class ListConsoleSupportRequests {
  constructor(private readonly store: Pick<SupportRequestStore, 'consolePage'>) {}

  async execute(query: {
    readonly status: SupportRequestStatus | null;
    readonly skip: number;
    readonly take: number;
  }): Promise<SupportRequestConsolePage> {
    const page = await this.store.consolePage(query);
    return {
      ...page,
      requests: page.requests.map(({ question, ...request }) => ({ ...request, title: requestTitle(question) })),
    };
  }
}
