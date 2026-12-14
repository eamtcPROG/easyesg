import type {
  DataSubjectRequestPage,
  DataSubjectRequestStore,
  DataSubjectRequestTransaction,
} from '../interfaces/data-subject-request-store.interface';
import type { DataSubjectRequestRecord } from '../models/data-subject-request.model';

/**
 * `DATA_SUBJECT_REQUEST_STORE` in memory (task 196): rows as they were appended, `replacedAt` and `corrects` read from
 * the rows around one as the repository reads them, and a `run` that throws keeping none of what it appended.
 */
export class FakeDataSubjectRequestStore implements DataSubjectRequestStore {
  /** The tickets on record, by reference — delete one to purge it. */
  readonly tickets = new Map<string, Date>();

  private rows: { readonly record: DataSubjectRequestRecord; readonly corrects: string | null }[] = [];

  constructor(private readonly now: () => Date) {}

  get records(): readonly DataSubjectRequestRecord[] {
    return this.rows.map((row) => this.asRead(row.record.id));
  }

  async run<T>(work: (store: DataSubjectRequestTransaction) => Promise<T>): Promise<T> {
    const before = [...this.rows];
    try {
      return await work({
        ticketSentAt: ({ reference }) => Promise.resolve(this.tickets.get(reference) ?? null),
        find: ({ id }) => Promise.resolve(this.rows.some((row) => row.record.id === id) ? this.asRead(id) : null),
        standing: ({ reference, kind }) =>
          Promise.resolve(
            this.records.find(
              (record) => record.reference === reference && record.kind === kind && record.replacedAt === null,
            )?.id ?? null,
          ),
        append: ({ corrects, ...facts }) => {
          const id = `record-${this.rows.length + 1}`;
          this.rows.push({ record: { ...facts, id, recordedAt: this.now(), corrects: null, replacedAt: null }, corrects });
          return Promise.resolve(this.asRead(id));
        },
      });
    } catch (error) {
      this.rows = before;
      throw error;
    }
  }

  page(query: { readonly skip: number; readonly take: number }): Promise<DataSubjectRequestPage> {
    const newestFirst = [...this.records].reverse();
    return Promise.resolve({ records: newestFirst.slice(query.skip, query.skip + query.take), total: newestFirst.length });
  }

  private asRead(id: string): DataSubjectRequestRecord {
    const row = this.rows.find(({ record }) => record.id === id);
    if (row === undefined) throw new Error(`no record ${id}`);
    const corrected = this.rows.find(({ record }) => record.id === row.corrects)?.record ?? null;
    const replacing = this.rows.find(({ corrects }) => corrects === id)?.record ?? null;
    return {
      ...row.record,
      corrects:
        corrected === null
          ? null
          : { id: corrected.id, reference: corrected.reference, recordedAt: corrected.recordedAt },
      replacedAt: replacing?.recordedAt ?? null,
    };
  }
}
