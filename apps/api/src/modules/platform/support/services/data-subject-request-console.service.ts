import { Injectable } from '@nestjs/common';
import { requestOperatorId } from '@api/modules/platform/admin/services/request-operator';
import type { DataSubjectRequestPage } from '../interfaces/data-subject-request-store.interface';
import type { DataSubjectRequestRecord } from '../models/data-subject-request.model';
import type { RequesterErasurePreview } from '../models/requester-erasure.model';
import { EraseRequester } from '../use-cases/erase-requester.use-case';
import { ListDataSubjectRequests } from '../use-cases/list-data-subject-requests.use-case';
import { PreviewRequesterErasure } from '../use-cases/preview-requester-erasure.use-case';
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
    private readonly previewErasure: PreviewRequesterErasure,
    private readonly eraseRequester: EraseRequester,
  ) {}

  list(query: { readonly skip: number; readonly take: number }): Promise<DataSubjectRequestPage> {
    return this.listRecords.execute(query);
  }

  record(command: RecordDataSubjectRequestCommand): Promise<DataSubjectRequestRecord> {
    return this.recordRequest.execute(command);
  }

  /** What erasing a ticket's sender would do (task 197), read in the operator's name. */
  previewOf(query: { readonly reference: string }): Promise<RequesterErasurePreview> {
    return this.previewErasure.execute({ ...query, operatorId: requestOperatorId() });
  }

  erase(command: { readonly reference: string }): Promise<DataSubjectRequestRecord> {
    return this.eraseRequester.execute({ ...command, operatorId: requestOperatorId() });
  }
}
