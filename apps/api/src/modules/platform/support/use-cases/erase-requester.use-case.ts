import type { Clock } from '@api/contracts/clock.port';
import { supportDayOf } from '../domain/data-subject-request';
import { erasurePlan } from '../domain/requester-erasure';
import {
  DataSubjectRequestTicketUnknownError,
  RequesterAlreadyErasedError,
  RequesterLastAdministratorError,
} from '../errors/support.errors';
import type { DataSubjectRequestStore } from '../interfaces/data-subject-request-store.interface';
import type { RequesterHoldingsRead, RequesterHoldingsReader } from '../interfaces/requester-holdings.interface';
import { DATA_SUBJECT_REQUEST_KIND, type DataSubjectRequestRecord } from '../models/data-subject-request.model';

/**
 * Erases the account data of a ticket's sender and writes the request's record, in one transaction (task 197; FR-207
 * behaviour 7, NFR-28, NFR-29; `architecture.md` §12.5.6's task-197 row).
 *
 * **What is held is read first, and the record says what that reading found** (row (4)): once the account is gone nothing
 * is left to find it by, and the categories kept are what the person is told. It is read before the transaction, because
 * it crosses organizations on the logged role, which holds no write and shares no transaction with one.
 *
 * **The database judges whom, and whether** (rows (1), (2)): `eraseRequester` takes the ticket's reference alone, and
 * answers the organizations that hold it back rather than erasing. The plan's own answer is asked too, so a refusal
 * usually costs nothing; the database's is the one that binds.
 *
 * **Erased and recorded together or not at all**: the record cannot say an erasure happened that did not, nor an erasure
 * go unrecorded. One stands per ticket, under the store's lock.
 */
export class EraseRequester {
  constructor(
    private readonly holdings: RequesterHoldingsReader,
    private readonly store: Pick<DataSubjectRequestStore, 'run'>,
    private readonly now: Clock,
  ) {}

  async execute(command: RequesterHoldingsRead): Promise<DataSubjectRequestRecord> {
    const { reference } = command;
    const held = await this.holdings.read(command);
    if (held === null) throw new DataSubjectRequestTicketUnknownError();
    const { erases, keeps, heldBackBy } = erasurePlan(held);
    if (heldBackBy.length > 0) throw new RequesterLastAdministratorError();

    const kind = DATA_SUBJECT_REQUEST_KIND.ERASURE;
    return this.store.run(async (store) => {
      if ((await store.standing({ reference, kind })) !== null) throw new RequesterAlreadyErasedError();
      const sentAt = await store.ticketSentAt({ reference });
      const erasure = await store.eraseRequester({ reference });
      if (sentAt === null || erasure === null) throw new DataSubjectRequestTicketUnknownError();
      if (erasure.heldBackBy.length > 0) throw new RequesterLastAdministratorError();

      const record = await store.append({
        reference,
        kind,
        receivedOn: supportDayOf(sentAt),
        fulfilledOn: supportDayOf(this.now()),
        categories: erases,
        retained: keeps,
        corrects: null,
      });
      if (erasure.jobIds.length > 0) await store.forgetJobs({ recordId: record.id, jobIds: erasure.jobIds });
      return record;
    });
  }
}
