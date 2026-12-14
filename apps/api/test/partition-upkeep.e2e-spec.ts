import type { DataSource, QueryRunner } from 'typeorm';
import { PartitionUpkeepStoreRepository } from '../src/infrastructure/persistence/platform/partition-upkeep-store.repository';
import { PARTITION_UPKEEP } from '../src/modules/platform/audit/constants/partition-upkeep.constants';
import { PartitionUpkeepHandler } from '../src/modules/platform/audit/consumers/partition-upkeep.handler';
import type { PartitionMetrics } from '../src/modules/platform/audit/interfaces/partition-metrics.interface';
import { KeepPartitions } from '../src/modules/platform/audit/use-cases/keep-partitions.use-case';
import { connectAs } from './support/database';

/**
 * The night's upkeep of the partitioned append-only stores (task 262; NFR-33, DR-6, §7.7, §12.5.7; `architecture.md`
 * §12.5.6's task-262 row).
 *
 * **The night runs as the worker runs it** — the handler, its use case and its store on `esg_worker`, given the payload
 * the dispatcher writes — and neither runtime role can make, cut or read the plan by any other way, which is asserted
 * too.
 *
 * **What it makes and what it cuts are shown inside the owner's rolled-back transactions**, since both turn on the
 * database's clock and the stores are made through 2028 today: the suite takes away the partition next month needs, or
 * adds one long past its retention, calls the function there and reads the catalogue back. Every range is reckoned
 * from the database's own month, in UTC as the partitions are bounded, so the suite holds on whatever day it runs.
 */
const STEP: Readonly<Record<string, 'month' | 'year'>> = {
  'audit.data_subject_request': 'month',
  'audit.metering_event': 'month',
  'audit.monitor_report_opening': 'year',
  'audit.support_access_log': 'year',
  'audit.system_audit_log': 'month',
  'core.field_change': 'year',
};
const STORES = Object.keys(STEP).sort();

/** A partition as the catalogue states it: its bounds, its span and whether it is sealed as §7.7 seals one. */
interface Partition {
  readonly part: string;
  readonly lower: string;
  readonly upper: string;
  readonly span: 'month' | 'year';
  readonly sealed: boolean;
}

/** One store's line of `audit.make_partitions_ahead()`. */
interface Night {
  readonly store: string;
  readonly made: number;
  readonly refused: number;
  readonly default_rows: string;
}

const THIS_MONTH = `date_trunc('month', now())`;
const NEXT_MONTH = `date_trunc('month', now()) + interval '1 month'`;
const HORIZON = `now() + interval '3 months'`;

describe('the partitions’ upkeep (task 262)', () => {
  let owner: DataSource;
  let worker: DataSource;
  let application: DataSource;

  beforeAll(async () => {
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-partition-upkeep-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-partition-upkeep-worker');
    application = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-partition-upkeep-app');
  });

  afterAll(async () => {
    await owner.destroy();
    await worker.destroy();
    await application.destroy();
  });

  /** Work in the owner's transaction, reading instants in UTC, rolled back whatever it did. */
  const rolledBack = async <T>(work: (runner: QueryRunner) => Promise<T>): Promise<T> => {
    const runner = owner.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await runner.query(`SET LOCAL TimeZone = 'UTC'`);
      return await work(runner);
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  };

  /** A statement's rows, typed as the caller reads them. */
  const rowsOf = async <T>(runner: QueryRunner, sql: string, parameters?: unknown[]): Promise<T[]> =>
    (await runner.query(sql, parameters)) as T[];

  /** Every bounded partition of a store, oldest first. */
  const partitionsOf = (runner: QueryRunner, store: string): Promise<Partition[]> =>
    rowsOf<Partition>(
      runner,
      `SELECT b.part::text AS part, b.lower::text AS lower, b.upper::text AS upper,
              CASE WHEN b.upper - b.lower > interval '31 days' THEN 'year' ELSE 'month' END AS span,
              (c.relrowsecurity AND c.relforcerowsecurity
               AND NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid)
               AND NOT EXISTS (SELECT 1 FROM aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
                                WHERE a.grantee <> c.relowner)
               AND (SELECT count(*) FROM pg_trigger t
                     WHERE t.tgrelid = c.oid AND t.tgname IN ('no_mutate', 'no_truncate')) = 2) AS sealed
         FROM audit.partition_bounds($1::regclass) b JOIN pg_class c ON c.oid = b.part
        ORDER BY b.lower`,
      [store],
    );

  /** The bounded partition holding the instant an SQL expression names, or none. */
  const covering = async (runner: QueryRunner, store: string, instant: string): Promise<string | null> => {
    const rows = await rowsOf<{ part: string }>(
      runner,
      `SELECT b.part::text AS part FROM audit.partition_bounds($1::regclass) b
        WHERE b.lower <= (${instant}) AND b.upper > (${instant})`,
      [store],
    );
    return rows.length === 0 ? null : rows[0].part;
  };

  /** Takes away the partition holding an instant, rows and all. */
  const takeAway = async (runner: QueryRunner, store: string, instant: string): Promise<void> => {
    const part = await covering(runner, store, instant);
    if (part === null) throw new Error(`no partition of ${store} holds ${instant}`);
    await runner.query(`ALTER TABLE ${store} DETACH PARTITION ${part}`);
    await runner.query(`DROP TABLE ${part}`);
  };

  /** Makes and seals a partition over a range, named as the upkeep names one; refuses a range already held. */
  const makePartition = async (
    runner: QueryRunner,
    input: { store: string; from: string; step: 'month' | 'year' },
  ): Promise<string> => {
    const [range] = await rowsOf<{ name: string; lower: string; upper: string }>(
      runner,
      `SELECT $1::text || '_' || to_char(f, $2::text) AS name, f::text AS lower,
              (f + ('1 ' || $3::text)::interval)::text AS upper
         FROM (SELECT ${input.from} AS f) range`,
      [input.store, input.step === 'month' ? 'YYYY_MM' : 'YYYY', input.step],
    );
    await runner.query(
      `CREATE TABLE ${range.name} PARTITION OF ${input.store} FOR VALUES FROM ('${range.lower}') TO ('${range.upper}')`,
    );
    await runner.query(`CALL audit.seal_partition('${range.name}')`);
    return range.name;
  };

  const exists = async (runner: QueryRunner, part: string): Promise<boolean> => {
    const [{ found }] = await rowsOf<{ found: boolean }>(runner, `SELECT to_regclass($1) IS NOT NULL AS found`, [part]);
    return found;
  };

  it('runs the night as the worker runs it, reporting every store’s default partition onto the gauge', async () => {
    const counted: { store: string; defaultRows: number }[] = [];
    const metrics: PartitionMetrics = { counted: (input) => counted.push(input) };
    const handler = new PartitionUpkeepHandler(new KeepPartitions(new PartitionUpkeepStoreRepository(worker), metrics));

    await handler.handle(
      { occurredAtMicros: Date.now() * 1000 },
      { jobId: 'task262', jobName: PARTITION_UPKEEP, attempt: 1, attempts: 1 },
    );

    expect(counted.map((reading) => reading.store).sort()).toEqual(STORES);
    for (const reading of counted) {
      const counts = Number.isSafeInteger(reading.defaultRows) && reading.defaultRows >= 0;
      expect({ store: reading.store, counts }).toEqual({ store: reading.store, counts: true });
    }
  });

  it('refuses a job that did not come from the dispatcher before making or cutting anything', async () => {
    const asked: string[] = [];
    const handler = new PartitionUpkeepHandler(
      new KeepPartitions(
        {
          makeAhead: () => {
            asked.push('make');
            return Promise.resolve([]);
          },
          dropExpired: () => {
            asked.push('cut');
            return Promise.resolve([]);
          },
        },
        { counted: () => undefined },
      ),
    );

    await expect(
      handler.handle({}, { jobId: 'task262', jobName: PARTITION_UPKEEP, attempt: 1, attempts: 1 }),
    ).rejects.toThrow(/carries no occurredAtMicros/);
    expect(asked).toEqual([]);
  });

  it('makes each partition missing up to a quarter ahead, by its store’s step, named and sealed, and none past it', async () => {
    await rolledBack(async (runner) => {
      const before = new Map<string, Set<string>>();
      for (const store of STORES) {
        await takeAway(runner, store, NEXT_MONTH);
        before.set(store, new Set((await partitionsOf(runner, store)).map((partition) => partition.part)));
      }

      const night = await rowsOf<Night>(
        runner,
        `SELECT store, made, refused, default_rows FROM audit.make_partitions_ahead() ORDER BY store`,
      );
      expect(night.map((row) => row.store)).toEqual(STORES);

      const [{ horizon }] = await rowsOf<{ horizon: string }>(runner, `SELECT (${HORIZON})::text AS horizon`);
      for (const store of STORES) {
        for (const instant of [THIS_MONTH, NEXT_MONTH, HORIZON]) {
          expect({ store, instant, held: (await covering(runner, store, instant)) !== null }).toEqual({
            store,
            instant,
            held: true,
          });
        }

        const made = (await partitionsOf(runner, store)).filter((partition) => !before.get(store)?.has(partition.part));
        const line = night.find((row) => row.store === store);
        expect({ store, made: line?.made, refused: line?.refused }).toEqual({ store, made: made.length, refused: 0 });
        expect(made.length).toBeGreaterThan(0);
        for (const partition of made) {
          const [year, month] = partition.lower.slice(0, 7).split('-');
          expect(partition).toEqual({
            part: STEP[store] === 'month' ? `${store}_${year}_${month}` : `${store}_${year}`,
            lower: partition.lower,
            upper: partition.upper,
            span: STEP[store],
            sealed: true,
          });
          expect({ part: partition.part, pastHorizon: partition.lower > horizon }).toEqual({
            part: partition.part,
            pastHorizon: false,
          });
        }
      }
    });
  });

  it('cuts a partition whose rows are all past its store’s retention, keeping the next and every store with none', async () => {
    await rolledBack(async (runner) => {
      const expired = `${THIS_MONTH} - interval '25 months'`;
      const kept = `${THIS_MONTH} - interval '24 months'`;
      // A data-subject request's record is kept six years (task 196): the month ending six years before now is cut.
      const sixYearsExpired = `${THIS_MONTH} - interval '73 months'`;
      const sixYearsKept = `${THIS_MONTH} - interval '72 months'`;
      const cut = [
        await makePartition(runner, { store: 'audit.metering_event', from: expired, step: 'month' }),
        await makePartition(runner, { store: 'audit.system_audit_log', from: expired, step: 'month' }),
        await makePartition(runner, { store: 'audit.data_subject_request', from: sixYearsExpired, step: 'month' }),
      ];
      const left = [
        await makePartition(runner, { store: 'audit.metering_event', from: kept, step: 'month' }),
        await makePartition(runner, { store: 'audit.system_audit_log', from: kept, step: 'month' }),
        await makePartition(runner, { store: 'audit.data_subject_request', from: sixYearsKept, step: 'month' }),
        // Past the log's and the stream's 24 months, and this store's own six years away.
        await makePartition(runner, { store: 'audit.data_subject_request', from: expired, step: 'month' }),
        await makePartition(runner, { store: 'core.field_change', from: `'2001-01-01'::timestamptz`, step: 'year' }),
        await makePartition(runner, {
          store: 'audit.support_access_log',
          from: `'2001-01-01'::timestamptz`,
          step: 'year',
        }),
        await makePartition(runner, {
          store: 'audit.monitor_report_opening',
          from: `'2001-01-01'::timestamptz`,
          step: 'year',
        }),
      ];

      const answered = await rowsOf<{ cut: string }>(runner, `SELECT audit.drop_expired_partitions() AS cut`);
      const named = answered.map((row) => row.cut);

      for (const part of cut) {
        expect({ part, named: named.includes(part), exists: await exists(runner, part) }).toEqual({
          part,
          named: true,
          exists: false,
        });
      }
      for (const part of left) {
        expect({ part, named: named.includes(part), exists: await exists(runner, part) }).toEqual({
          part,
          named: false,
          exists: true,
        });
      }
    });
  });

  it('makes nothing over a row in a default partition, and counts the row there', async () => {
    await rolledBack(async (runner) => {
      const baseline = await rowsOf<Night>(
        runner,
        `SELECT store, made, refused, default_rows FROM audit.make_partitions_ahead() WHERE store = 'audit.metering_event'`,
      );
      await takeAway(runner, 'audit.metering_event', NEXT_MONTH);
      await runner.query(`SELECT set_config('app.current_org', gen_random_uuid()::text, true)`);
      await runner.query(
        `INSERT INTO audit.metering_event (organization_id, action, quantity, event_key, occurred_at)
         VALUES (current_setting('app.current_org')::uuid, 'probe.partition_upkeep', 1, gen_random_uuid()::text,
                 ${NEXT_MONTH} + interval '14 days')`,
      );

      const [line] = await rowsOf<Night>(
        runner,
        `SELECT store, made, refused, default_rows FROM audit.make_partitions_ahead() WHERE store = 'audit.metering_event'`,
      );

      expect({ refused: line.refused >= 1, defaultRows: Number(line.default_rows) }).toEqual({
        refused: true,
        defaultRows: Number(baseline[0].default_rows) + 1,
      });
      expect(await covering(runner, 'audit.metering_event', NEXT_MONTH)).toBeNull();
    });
  });

  it('lets the worker make and cut only through the two functions, and the application not at all', async () => {
    await expect(
      worker.query(
        `CREATE TABLE audit.metering_event_2099_01 PARTITION OF audit.metering_event
           FOR VALUES FROM ('2099-01-01') TO ('2099-02-01')`,
      ),
    ).rejects.toThrow(/permission denied for schema audit/);
    const [{ part }]: { part: string }[] = await owner.query(
      `SELECT b.part::text AS part FROM audit.partition_bounds('audit.metering_event') b ORDER BY b.lower DESC LIMIT 1`,
    );
    await expect(worker.query(`ALTER TABLE audit.metering_event DETACH PARTITION ${part}`)).rejects.toThrow(
      /must be owner/,
    );
    await expect(worker.query(`SELECT * FROM audit.partition_plan()`)).rejects.toThrow(
      /permission denied for function partition_plan/,
    );
    await expect(worker.query(`CALL audit.seal_partition('${part}')`)).rejects.toThrow(
      /permission denied for procedure seal_partition/,
    );

    await expect(application.query(`SELECT * FROM audit.make_partitions_ahead()`)).rejects.toThrow(
      /permission denied for function make_partitions_ahead/,
    );
    await expect(application.query(`SELECT audit.drop_expired_partitions()`)).rejects.toThrow(
      /permission denied for function drop_expired_partitions/,
    );
  });
});
