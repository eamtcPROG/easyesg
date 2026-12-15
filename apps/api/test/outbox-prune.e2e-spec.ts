import { Logger } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import type { DataSource } from 'typeorm';
import { OutboxDispatcher } from '../src/infrastructure/outbox/outbox-dispatcher.service';
import { writeOutboxEvent } from '../src/infrastructure/outbox/outbox-writer';
import { OutboxPruneStoreRepository } from '../src/infrastructure/persistence/platform/outbox-prune-store.repository';
import { BullFinishedJobs } from '../src/infrastructure/queue/bull-finished-jobs';
import { EXPORT_QUEUE, OUTBOX_QUEUE } from '../src/infrastructure/queue/queue.constants';
import { OUTBOX_PRUNE } from '../src/modules/platform/audit/constants/outbox-prune.constants';
import { OutboxPruneHandler } from '../src/modules/platform/audit/consumers/outbox-prune.handler';
import { PruneOutbox } from '../src/modules/platform/audit/use-cases/prune-outbox.use-case';
import { connectAs, databaseNow } from './support/database';

/**
 * The outbox's dispatched rows and their finished jobs, pruned (task 279; OQ-54, §12.5.7; `architecture.md` §12.5.6's
 * task-279 row).
 *
 * **Three things can go wrong, and each is proven against a real queue and the real table**: a row or a job left past
 * its thirty days, with the address it carries; one removed early, or while its work is still to be done; and a message
 * sent twice because the job that would have refused the second one is gone. The queues are the suite's own prefix, as
 * `outbox.e2e-spec.ts` explains, and the prune runs as the worker runs it, on `esg_worker`.
 *
 * Rows are aged by their owner, a minute either side of the line, since the functions measure by the database's clock.
 */
const ORGANIZATION = '01920000-0000-7000-8000-000000000279';
const QUEUE_PREFIX = 'bull:e2e-outbox-prune';
const CONNECTION = {
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10),
  // As `queue.module.ts` sets it: a worker blocks on Redis, and a retry limit would abort one that is only waiting.
  maxRetriesPerRequest: null,
};

/** Kinds no module writes, so what the night counts by kind is this suite's alone. */
const KIND = { SENT: 'task279.sent', REFUSED: 'task279.refused', EXPORT: 'task279.export' } as const;

/** One attempt, so a refused job is failed at once; the exports on their own queue, as `@OnQueue` puts them. */
const PLACEMENT = {
  of: (jobName: string) => ({
    queue: jobName === KIND.EXPORT ? EXPORT_QUEUE : OUTBOX_QUEUE,
    retry: { attempts: 1, backoff: { type: 'exponential', delay: 1 } },
  }),
};

const PAST = `interval '720 hours' + interval '1 minute'`;
const WITHIN = `interval '720 hours' - interval '1 minute'`;

describe('the outbox prune (task 279)', () => {
  let owner: DataSource;
  let worker: DataSource;
  let outboxQueue: Queue;
  let exportQueue: Queue;
  let prune: PruneOutbox;

  beforeAll(async () => {
    owner = await connectAs('DB_MIGRATOR_USER', 'DB_MIGRATOR_PASSWORD', 'easyesg-prune-owner');
    worker = await connectAs('DB_WORKER_USER', 'DB_WORKER_PASSWORD', 'easyesg-prune-worker');
    outboxQueue = new Queue(OUTBOX_QUEUE, { prefix: QUEUE_PREFIX, connection: CONNECTION });
    exportQueue = new Queue(EXPORT_QUEUE, { prefix: QUEUE_PREFIX, connection: CONNECTION });
    prune = new PruneOutbox(new OutboxPruneStoreRepository(worker), new BullFinishedJobs(outboxQueue, exportQueue));
  }, 30_000);

  const clear = async () => {
    await owner.query(`DELETE FROM audit.outbox_event WHERE organization_id = $1`, [ORGANIZATION]);
    await outboxQueue.obliterate({ force: true });
    await exportQueue.obliterate({ force: true });
  };
  beforeEach(clear);

  afterAll(async () => {
    if (owner?.isInitialized) await clear();
    await outboxQueue?.close();
    await exportQueue?.close();
    if (worker?.isInitialized) await worker.destroy();
    if (owner?.isInitialized) await owner.destroy();
  });

  const write = async (key: string, eventType: string = KIND.SENT) => {
    const runner = owner.createQueryRunner();
    await runner.connect();
    try {
      await runner.startTransaction();
      await writeOutboxEvent(runner, {
        eventType,
        payload: { email: `${key}@task279.example.md`, token: 'raw-link-token' },
        organizationId: ORGANIZATION,
        idempotencyKey: key,
      });
      await runner.commitTransaction();
    } finally {
      await runner.release();
    }
  };

  const dispatcherOver = (dataSource: DataSource) =>
    new OutboxDispatcher(dataSource, outboxQueue, exportQueue, PLACEMENT);

  /** Hands every pending row to the queue — exactly the ones this suite wrote, which a stray row would break. */
  const dispatch = async (expected: number) => expect(await dispatcherOver(owner).dispatchBatch()).toBe(expected);

  /** Runs what is waiting on both queues to its end, as the worker would, and answers the ids it ran. */
  const runJobs = async (): Promise<string[]> => {
    const ran: string[] = [];
    const workers = [OUTBOX_QUEUE, EXPORT_QUEUE].map(
      (name) =>
        new Worker(
          name,
          (job) => {
            ran.push(job.id ?? '');
            return job.name === KIND.REFUSED ? Promise.reject(new Error('451 try again later')) : Promise.resolve();
          },
          { prefix: QUEUE_PREFIX, connection: CONNECTION },
        ),
    );
    try {
      for (;;) {
        const left = await Promise.all(
          [outboxQueue, exportQueue].map((queue) => queue.getJobCountByTypes('waiting', 'active', 'delayed')),
        );
        if (left.every((count) => count === 0)) return ran.sort();
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
    } finally {
      await Promise.all(workers.map((one) => one.close()));
    }
  };

  const age = (keys: readonly string[], by: string) =>
    owner.query(`UPDATE audit.outbox_event SET dispatched_at = now() - (${by}) WHERE idempotency_key = ANY($1::text[])`, [
      keys,
    ]);

  const rowsLeft = async (): Promise<string[]> => {
    const rows: { idempotency_key: string }[] = await owner.query(
      `SELECT idempotency_key FROM audit.outbox_event WHERE organization_id = $1 ORDER BY idempotency_key`,
      [ORGANIZATION],
    );
    return rows.map((row) => row.idempotency_key);
  };

  const jobsLeft = async (): Promise<string[]> => {
    const jobs = await Promise.all([outboxQueue, exportQueue].map((queue) => queue.getJobs()));
    return jobs
      .flat()
      .map((job) => job.id ?? '')
      .sort();
  };

  it('removes a row past thirty days with the job it became, from either queue, and neither a minute earlier', async () => {
    await write('old/sent');
    await write('old/export', KIND.EXPORT);
    await write('new/sent');
    await write('new/export', KIND.EXPORT);
    await dispatch(4);
    await runJobs();
    await age(['old/sent', 'old/export'], PAST);
    await age(['new/sent', 'new/export'], WITHIN);

    await prune.execute();

    expect(await rowsLeft()).toEqual(['new/export', 'new/sent']);
    expect(await jobsLeft()).toEqual(['new/export', 'new/sent']);
  });

  it('removes a failed job with the rest, and says in the log how many of which kind, and whose nowhere', async () => {
    await write('old/refused-1', KIND.REFUSED);
    await write('old/refused-2', KIND.REFUSED);
    await write('new/refused', KIND.REFUSED);
    await dispatch(3);
    await runJobs();
    expect(await outboxQueue.getJobCountByTypes('failed')).toBe(3);
    await age(['old/refused-1', 'old/refused-2'], PAST);

    const said: string[] = [];
    const capture = (message: unknown) => void said.push(String(message));
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(capture);
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(capture);
    try {
      const now = await databaseNow(owner);
      await new OutboxPruneHandler(prune).handle(
        { occurredAtMicros: now.getTime() * 1000 },
        { jobId: `${OUTBOX_PRUNE}/today`, jobName: OUTBOX_PRUNE, attempt: 1, attempts: 11 },
      );
    } finally {
      log.mockRestore();
      warn.mockRestore();
    }

    expect(await rowsLeft()).toEqual(['new/refused']);
    expect(await jobsLeft()).toEqual(['new/refused']);
    expect(said.join('\n')).toContain(`${KIND.REFUSED} ×2`);
    expect(said.join('\n')).not.toMatch(/example\.md|old\/refused/);
  });

  it('keeps a row whose job is still to be done, however old, and removes the two once it is', async () => {
    await write('old/sent');
    await dispatch(1);
    await runJobs();
    // This one waits, as behind a worker that has been down.
    await write('old/waiting');
    await dispatch(1);
    await age(['old/waiting', 'old/sent'], PAST);

    expect((await prune.execute()).kept).toBe(1);
    expect(await rowsLeft()).toEqual(['old/waiting']);

    expect(await runJobs()).toEqual(['old/waiting']);
    await prune.execute();
    expect(await rowsLeft()).toEqual([]);
    expect(await jobsLeft()).toEqual([]);
  });

  it('never removes a row the queue refused, whatever its age: nothing was sent', async () => {
    await write('old/refused-by-queue');
    await owner.query(
      `UPDATE audit.outbox_event SET attempts = 10, occurred_at = now() - interval '1 year' WHERE idempotency_key = $1`,
      ['old/refused-by-queue'],
    );

    await prune.execute();

    expect(await rowsLeft()).toEqual(['old/refused-by-queue']);
  });

  describe('sends nothing twice (T-5)', () => {
    it('has nothing left to dispatch after a night: what went was marked dispatched', async () => {
      await write('old/sent');
      await dispatch(1);
      await runJobs();
      await age(['old/sent'], PAST);
      await prune.execute();

      await dispatch(0);
      expect(await runJobs()).toEqual([]);
    });

    /**
     * The one row whose second dispatch only its job can refuse: the worker died between the enqueue and the mark, so
     * the message went out and the row still reads pending. The prune may not take that job at any age.
     */
    it('leaves the job of a row whose mark was lost, so the queue still refuses its second dispatch', async () => {
      await write('old/mark-lost');
      await dispatch(1);
      expect(await runJobs()).toEqual(['old/mark-lost']);
      await owner.query(
        `UPDATE audit.outbox_event SET dispatched_at = NULL, occurred_at = now() - interval '1 year' WHERE idempotency_key = $1`,
        ['old/mark-lost'],
      );

      await prune.execute();
      expect(await jobsLeft()).toEqual(['old/mark-lost']);

      await dispatch(1);
      expect(await runJobs()).toEqual([]);
    });
  });

  describe('is bounded by the database, whatever it is asked', () => {
    const idOf = async (key: string): Promise<string> => {
      const [row]: { id: string }[] = await owner.query(`SELECT id FROM audit.outbox_event WHERE idempotency_key = $1`, [
        key,
      ]);
      return row.id;
    };

    it('deletes neither a pending row nor one dispatched within thirty days, named outright', async () => {
      await write('new/sent');
      await write('pending');
      await age(['new/sent'], WITHIN);

      const ids = [await idOf('new/sent'), await idOf('pending')];
      expect(await new OutboxPruneStoreRepository(worker).prune({ ids })).toBe(0);
      expect(await rowsLeft()).toEqual(['new/sent', 'pending']);
    });

    it('gives the worker no other way to delete one, and the request tier none', async () => {
      await expect(worker.query(`DELETE FROM audit.outbox_event WHERE organization_id = $1`, [ORGANIZATION])).rejects.toThrow(
        /permission denied/,
      );

      const app = await connectAs('DB_USER', 'DB_PASSWORD', 'easyesg-prune-app');
      try {
        await expect(app.query(`SELECT audit.prune_outbox('{}'::uuid[])`)).rejects.toThrow(/permission denied/);
        await expect(app.query(`SELECT * FROM audit.outbox_past_retention(NULL, 1)`)).rejects.toThrow(/permission denied/);
      } finally {
        await app.destroy();
      }
    });
  });
});
