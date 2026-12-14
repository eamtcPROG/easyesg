import { Injectable } from '@nestjs/common';
import type { DataSubjectRequestPage } from '../interfaces/data-subject-request-store.interface';
import type { DataSubjectRequestRecord } from '../models/data-subject-request.model';
import { ListDataSubjectRequests } from '../use-cases/list-data-subject-requests.use-case';
import {
  RecordDataSubjectRequest,
  type RecordDataSubjectRequestCommand,
} from '../use-cases/record-data-subject-request.use-case';

/**
 * A-22's record of data-subject requests (task 196; `architecture.md` §12.5.6's task-196 row (1)) — the service the
 * admin realm's controller calls, which is why the module exports it, beside `SupportRequestConsoleService`.
 */
@Injectable()
export class DataSubjectRequestConsoleService {
  constructor(
    private readonly listRecords: ListDataSubjectRequests,
    private readonly recordRequest: RecordDataSubjectRequest,
  ) {}

  list(query: { readonly skip: number; readonly take: number }): Promise<DataSubjectRequestPage> {
    return this.listRecords.execute(query);
  }

  record(command: RecordDataSubjectRequestCommand): Promise<DataSubjectRequestRecord> {
    return this.recordRequest.execute(command);
  }
}
