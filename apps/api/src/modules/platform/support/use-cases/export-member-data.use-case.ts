import type { Clock } from '@api/contracts/clock.port';
import { supportDayOf } from '../domain/data-subject-request';
import { exportedCategories } from '../domain/member-export';
import { DataSubjectRequestTicketUnknownError, RequesterHasNoAccountError } from '../errors/support.errors';
import type {
  DataSubjectRequestStore,
  DataSubjectRequestTransaction,
} from '../interfaces/data-subject-request-store.interface';
import type { MemberDataRead, MemberDataReader } from '../interfaces/member-data.interface';
import { DATA_SUBJECT_REQUEST_KIND } from '../models/data-subject-request.model';
import type { MemberData } from '../models/member-export.model';

export interface MemberExport {
  /** The record standing for the request: the one this export wrote, or the one an earlier export did. */
  readonly recordId: string;
  readonly member: MemberData;
  readonly generatedAt: Date;
}

/**
 * Answers a portability request: the data about the ticket's sender, and the request's record (task 198; FR-207
 * behaviour 10, NFR-28; `architecture.md` §12.5.6's task-198 row).
 *
 * **The record is written with the file** (row (4)), dated today and naming what the file holds, so no export goes
 * unrecorded. **Made again it writes nothing**: a file lost before it was sent is made anew, and the request was still
 * carried out once. One record stands per ticket and kind, judged under the store's lock, so two operators at once
 * write one.
 *
 * **The data is read before the record**, on the logged role, which shares no transaction with a write; a failed write
 * leaves a read that was logged and a file nobody was given.
 */
export class ExportMemberData {
  constructor(
    private readonly members: MemberDataReader,
    private readonly store: Pick<DataSubjectRequestStore, 'run'>,
    private readonly now: Clock,
  ) {}

  async execute(command: MemberDataRead): Promise<MemberExport> {
    const { reference } = command;
    const read = await this.members.read(command);
    if (read === null) throw new DataSubjectRequestTicketUnknownError();
    const { member } = read;
    if (member === null) throw new RequesterHasNoAccountError();

    const generatedAt = this.now();
    const recordId = await this.store.run(
      async (store) =>
        (await store.standing({ reference, kind: DATA_SUBJECT_REQUEST_KIND.PORTABILITY })) ??
        (await this.record(store, { reference, member, generatedAt })),
    );
    return { recordId, member, generatedAt };
  }

  private async record(
    store: DataSubjectRequestTransaction,
    input: { readonly reference: string; readonly member: MemberData; readonly generatedAt: Date },
  ): Promise<string> {
    const { reference, member, generatedAt } = input;
    const sentAt = await store.ticketSentAt({ reference });
    if (sentAt === null) throw new DataSubjectRequestTicketUnknownError();
    const { id } = await store.append({
      reference,
      kind: DATA_SUBJECT_REQUEST_KIND.PORTABILITY,
      receivedOn: supportDayOf(sentAt),
      fulfilledOn: supportDayOf(generatedAt),
      categories: exportedCategories(member),
      retained: [],
      corrects: null,
    });
    return id;
  }
}
