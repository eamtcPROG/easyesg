import type { Clock } from '@api/contracts/clock.port';
import { calendarDateIn, isLegalDate, type LegalDate } from '@api/contracts/types/time';
import { SUPPORT_TIMEZONE } from '../constants/support.constants';
import { categoriesFit, statesTheSame } from '../domain/data-subject-request';
import {
  DataSubjectRequestAlreadyRecordedError,
  DataSubjectRequestCategoriesError,
  DataSubjectRequestFulfilledBeforeReceivedError,
  DataSubjectRequestFulfilmentInvalidError,
  DataSubjectRequestNotFoundError,
  DataSubjectRequestReplacedError,
  DataSubjectRequestTicketUnknownError,
  DataSubjectRequestUnchangedError,
} from '../errors/support.errors';
import type {
  DataSubjectRequestStore,
  DataSubjectRequestTransaction,
} from '../interfaces/data-subject-request-store.interface';
import {
  orderedCategories,
  type DataSubjectRequestKind,
  type DataSubjectRequestRecord,
  type PersonalDataCategory,
} from '../models/data-subject-request.model';

export interface RecordDataSubjectRequestCommand {
  readonly reference: string;
  readonly kind: DataSubjectRequestKind;
  /** A day in Chișinău, `YYYY-MM-DD`. */
  readonly fulfilledOn: string;
  readonly categories: readonly PersonalDataCategory[];
  readonly retained: readonly PersonalDataCategory[];
  /** The record this one corrects, or `null` for a request recorded for the first time. */
  readonly corrects: string | null;
}

/**
 * Writes the record of a data-subject request once it was carried out, or a correction of one (task 196; FR-207
 * behaviour 2, NFR-28; `architecture.md` §12.5.6's task-196 row).
 *
 * **The day the request arrived is the ticket's**, read here and never taken from the caller (row (4)). A correction
 * that keeps its ticket takes the day from the record it corrects, so it can still be made once the ticket is purged
 * after its 24 months; one naming another ticket needs that ticket on record, as a new record does.
 *
 * **One record stands per ticket and kind** (row (2)), judged inside the store's lock: a new record where one stands is
 * refused, and so is a correction onto a ticket and kind another record already stands for.
 */
export class RecordDataSubjectRequest {
  constructor(
    private readonly store: Pick<DataSubjectRequestStore, 'run'>,
    private readonly now: Clock,
  ) {}

  async execute(command: RecordDataSubjectRequestCommand): Promise<DataSubjectRequestRecord> {
    const stated = {
      reference: command.reference,
      kind: command.kind,
      fulfilledOn: this.fulfilmentDay(command.fulfilledOn),
      categories: orderedCategories(command.categories),
      retained: orderedCategories(command.retained),
    };
    if (!categoriesFit(stated)) throw new DataSubjectRequestCategoriesError();

    return this.store.run(async (store) => {
      const corrected = command.corrects === null ? null : await this.correctable(store, command.corrects);
      const receivedOn =
        corrected?.reference === stated.reference ? corrected.receivedOn : await this.arrivalOf(store, stated.reference);
      if (stated.fulfilledOn.date < receivedOn.date) throw new DataSubjectRequestFulfilledBeforeReceivedError();

      const facts = { ...stated, receivedOn };
      if (corrected !== null && statesTheSame(corrected, facts)) throw new DataSubjectRequestUnchangedError();

      const standing = await store.standing({ reference: facts.reference, kind: facts.kind });
      if (standing !== null && standing !== corrected?.id) throw new DataSubjectRequestAlreadyRecordedError();

      return store.append({ ...facts, corrects: corrected?.id ?? null });
    });
  }

  /** The day carried out, refused where it is no calendar day or has not come yet in Chișinău. */
  private fulfilmentDay(date: string): LegalDate {
    const day = { date, timezone: SUPPORT_TIMEZONE };
    const today = calendarDateIn({ instant: this.now(), timezone: SUPPORT_TIMEZONE });
    if (!isLegalDate(day) || date > today) throw new DataSubjectRequestFulfilmentInvalidError();
    return day;
  }

  private async correctable(store: DataSubjectRequestTransaction, id: string): Promise<DataSubjectRequestRecord> {
    const record = await store.find({ id });
    if (record === null) throw new DataSubjectRequestNotFoundError();
    if (record.replacedAt !== null) throw new DataSubjectRequestReplacedError();
    return record;
  }

  private async arrivalOf(store: DataSubjectRequestTransaction, reference: string): Promise<LegalDate> {
    const sentAt = await store.ticketSentAt({ reference });
    if (sentAt === null) throw new DataSubjectRequestTicketUnknownError();
    return { date: calendarDateIn({ instant: sentAt, timezone: SUPPORT_TIMEZONE }), timezone: SUPPORT_TIMEZONE };
  }
}
