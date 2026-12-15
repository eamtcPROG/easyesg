import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource, EntityManager } from 'typeorm';
import { writeOutboxEvent } from '@api/infrastructure/outbox/outbox-writer';
import { REQUESTER_ERASED } from '@api/modules/platform/support/constants/support.constants';
import type {
  DataSubjectRequestPage,
  DataSubjectRequestStore,
  DataSubjectRequestTransaction,
} from '@api/modules/platform/support/interfaces/data-subject-request-store.interface';
import type {
  DataSubjectRequestKind,
  DataSubjectRequestRecord,
  PersonalDataCategory,
} from '@api/modules/platform/support/models/data-subject-request.model';
import { CORE_DATA_SOURCE } from '../data-source';

interface RecordRow {
  readonly id: string;
  readonly recorded_at: Date;
  readonly reference: string;
  readonly kind: DataSubjectRequestKind;
  readonly received_on: string;
  readonly received_on_tz: string;
  readonly fulfilled_on: string;
  readonly fulfilled_on_tz: string;
  readonly categories: PersonalDataCategory[];
  readonly retained: PersonalDataCategory[];
  readonly corrected_id: string | null;
  readonly corrected_reference: string | null;
  readonly corrected_recorded_at: Date | null;
  readonly replaced_at: Date | null;
}

/**
 * A record with the two it may stand beside: the one it corrects, where that is still kept, and the one that replaced it.
 * `::text` on both days, since the driver would make a `Date` of a `date` (§7.9).
 */
const RECORD = `
  SELECT r.id, r.recorded_at, r.reference, r.kind,
         r.received_on::text AS received_on, r.received_on_tz,
         r.fulfilled_on::text AS fulfilled_on, r.fulfilled_on_tz,
         r.categories, r.retained,
         c.id AS corrected_id, c.reference AS corrected_reference, c.recorded_at AS corrected_recorded_at,
         (SELECT min(n.recorded_at) FROM audit.data_subject_request n WHERE n.corrects = r.id) AS replaced_at
    FROM audit.data_subject_request r
    LEFT JOIN audit.data_subject_request c ON c.id = r.corrects
`;

/** The `CHECK`s hold every closed vocabulary here, so a row's members need no narrowing. */
const recordOf = (row: RecordRow): DataSubjectRequestRecord => ({
  id: row.id,
  recordedAt: row.recorded_at,
  reference: row.reference,
  kind: row.kind,
  receivedOn: { date: row.received_on, timezone: row.received_on_tz },
  fulfilledOn: { date: row.fulfilled_on, timezone: row.fulfilled_on_tz },
  categories: row.categories,
  retained: row.retained,
  corrects:
    row.corrected_id === null || row.corrected_reference === null || row.corrected_recorded_at === null
      ? null
      : { id: row.corrected_id, reference: row.corrected_reference, recordedAt: row.corrected_recorded_at },
  replacedAt: row.replaced_at,
});

/**
 * `DATA_SUBJECT_REQUEST_STORE` (task 196; `1796774400000-data-subject-request.ts`; `architecture.md` §12.5.6's task-196
 * row (5)). **On the `DataSource`**, for `SupportRequestStoreRepository`'s reason: the table names no organization and has
 * no row security, and an admin-realm request has no tenant transaction to join. As `esg_app`, which may append and read
 * and nothing else.
 */
@Injectable()
export class DataSubjectRequestStoreRepository implements DataSubjectRequestStore {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  run<T>(work: (store: DataSubjectRequestTransaction) => Promise<T>): Promise<T> {
    return this.dataSource.transaction(async (manager) => {
      await manager.query(`SELECT pg_advisory_xact_lock(hashtextextended('audit.data_subject_request', 0))`);
      return work(transactionOver(manager));
    });
  }

  async page(query: { readonly skip: number; readonly take: number }): Promise<DataSubjectRequestPage> {
    const [rows, [{ total }]] = await Promise.all([
      this.dataSource.query<RecordRow[]>(`${RECORD} ORDER BY r.recorded_at DESC, r.id DESC OFFSET $1 LIMIT $2`, [
        query.skip,
        query.take,
      ]),
      this.dataSource.query<{ total: number }[]>(`SELECT count(*)::int AS total FROM audit.data_subject_request`),
    ]);
    return { records: rows.map(recordOf), total };
  }
}

/** The statements one `run` may make, on its transaction. */
const transactionOver = (manager: EntityManager): DataSubjectRequestTransaction => {
  const find = async ({ id }: { readonly id: string }): Promise<DataSubjectRequestRecord | null> => {
    const [row] = await manager.query<(RecordRow | undefined)[]>(`${RECORD} WHERE r.id = $1`, [id]);
    return row === undefined ? null : recordOf(row);
  };

  return {
    find,

    ticketSentAt: async ({ reference }) => {
      const [ticket] = await manager.query<({ sent_at: Date } | undefined)[]>(
        `SELECT sent_at FROM identity.support_request WHERE reference = $1`,
        [reference],
      );
      return ticket?.sent_at ?? null;
    },

    standing: async ({ reference, kind }) => {
      const [row] = await manager.query<({ id: string } | undefined)[]>(
        `SELECT r.id FROM audit.data_subject_request r
          WHERE r.reference = $1 AND r.kind = $2
            AND NOT EXISTS (SELECT 1 FROM audit.data_subject_request n WHERE n.corrects = r.id)`,
        [reference, kind],
      );
      return row?.id ?? null;
    },

    append: async (record) => {
      const [{ id }] = await manager.query<{ id: string }[]>(
        `INSERT INTO audit.data_subject_request
           (reference, kind, received_on, received_on_tz, fulfilled_on, fulfilled_on_tz, categories, retained, corrects)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          record.reference,
          record.kind,
          record.receivedOn.date,
          record.receivedOn.timezone,
          record.fulfilledOn.date,
          record.fulfilledOn.timezone,
          record.categories,
          record.retained,
          record.corrects,
        ],
      );
      const written = await find({ id });
      if (written === null) throw new Error('a data-subject request’s record was not readable in the transaction that wrote it');
      return written;
    },

    eraseRequester: async ({ reference }) => {
      const [erasure] = await manager.query<({ held_back_by: string[]; forgotten_jobs: string[] } | undefined)[]>(
        `SELECT held_back_by, forgotten_jobs FROM identity.erase_requester($1)`,
        [reference],
      );
      return erasure === undefined ? null : { heldBackBy: erasure.held_back_by, jobIds: erasure.forgotten_jobs };
    },

    forgetJobs: async ({ recordId, jobIds }) => {
      const { queryRunner } = manager;
      if (queryRunner === undefined) throw new Error('an erasure’s jobs are forgotten on the transaction that erased it');
      await writeOutboxEvent(queryRunner, {
        eventType: REQUESTER_ERASED,
        // The platform's: the jobs were sent for whichever organizations the person dealt with, or none.
        organizationId: null,
        payload: { jobIds },
        idempotencyKey: `${REQUESTER_ERASED}/${recordId}`,
      });
    },
  };
};
