import { Injectable } from '@nestjs/common';
import type { SupportRequestConsolePage, SupportRequestStatus } from '../models/support-request-status.model';
import {
  ListConsoleSupportRequests,
} from '../use-cases/list-console-support-requests.use-case';
import { MarkSupportRequest, type MarkSupportRequestCommand } from '../use-cases/mark-support-request.use-case';

/**
 * A-22 (task 239; `architecture.md` §12.5.6's task-239 row (5)) — the service the admin realm's controller calls, which
 * is why the module exports it, as A-23's is from `platform/content`.
 */
@Injectable()
export class SupportRequestConsoleService {
  constructor(
    private readonly listRequests: ListConsoleSupportRequests,
    private readonly markRequest: MarkSupportRequest,
  ) {}

  list(query: {
    readonly status: SupportRequestStatus | null;
    readonly skip: number;
    readonly take: number;
  }): Promise<SupportRequestConsolePage> {
    return this.listRequests.execute(query);
  }

  mark(command: MarkSupportRequestCommand): Promise<void> {
    return this.markRequest.execute(command);
  }
}
