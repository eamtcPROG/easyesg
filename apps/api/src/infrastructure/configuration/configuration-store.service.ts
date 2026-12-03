import { Injectable, Logger, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { CORE_DATA_SOURCE } from '../persistence/data-source';
import { CONFIG_POLL_INTERVAL_MS } from './configuration.constants';

/** One scheduled entry: a version of an artefact, and the dates it is in force for. */
interface ScheduledEntry {
  kind: string;
  scope: string;
  revision: number;
  payload: Record<string, unknown>;
  /** Inclusive. PostgreSQL canonicalises a daterange to `[)`, so the bounds need no inspection. */
  validFrom: string | null;
  /** Exclusive, or null for an unbounded artefact such as a locale registration. */
  validTo: string | null;
  publishedAt: Date | null;
}

export interface ConfigEntry<T = Record<string, unknown>> {
  kind: string;
  scope: string;
  revision: number;
  payload: T;
  /**
   * When the version in force was published — an instant, `config.entry_version.published_at` (task 229: S-33's *Updated*
   * day). Every publication writes it; the column admits `null` only for a draft, which no schedule holds.
   */
  publishedAt: Date | null;
}

/**
 * The read model AD-4 describes: a cached view of what is in force, stamped with a config version,
 * rebuilt when a poll of the single-row version table says it moved.
 *
 * **Version-based, not event-based, and AD-4 rejected the alternative for a stated reason.**
 * `LISTEN/NOTIFY` needs a pinned session, which PgBouncer in transaction pooling mode does not
 * provide, and `NOTIFY` is lossy — a replica disconnected during the notify never learns it missed
 * one and stays indefinitely stale. A poll cannot miss anything: the worst case is one interval
 * behind, which is bounded and self-correcting.
 *
 * The poll reads **one row**. It is not a periodic reload of the configuration; it is a periodic
 * question about whether a reload is needed, and the answer is almost always no.
 */
@Injectable()
export class ConfigurationStore implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(ConfigurationStore.name);
  private timer?: NodeJS.Timeout;
  private version = -1n;
  private entries: ScheduledEntry[] = [];
  /**
   * The refresh in flight, which the next one waits behind. Two may be asked for at once — the timer's poll and a
   * publication's own (`legal-controller-store.repository.ts` and its siblings) — and each reads the version and then
   * the schedule on connections of their own, so the one that began first, on an older version, could finish last and
   * put back the cache the other had just built: a replica serving what was in force before a publication it had
   * itself confirmed, until the next poll. Found by A-21's journey at Stage 4's close; one at a time, each reads after
   * the last has written, and a cache never moves backwards.
   */
  private refreshing: Promise<unknown> = Promise.resolve();

  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async onModuleInit(): Promise<void> {
    await this.refreshIfStale();
    this.timer = setInterval(() => void this.poll(), CONFIG_POLL_INTERVAL_MS);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** The store version this replica's cache was built from. A test asserts propagation on it. */
  get cachedVersion(): bigint {
    return this.version;
  }

  /**
   * What is in force for `kind`/`scope` on a given day.
   *
   * The date is a **calendar date**, not an instant, and that is NFR-34 rather than convenience:
   * which factor set applies on 1 January is a local-calendar fact, and an answer that changed with
   * the reader's timezone would restate a reported figure (NFR-87).
   *
   * One named input, because `kind` and `scope` are both free-form strings: swapped positionally
   * the lookup compiles and answers `undefined`, which every caller reads as "nothing registered"
   * (CLAUDE.md, "An application-boundary call takes one object").
   */
  get<T = Record<string, unknown>>(query: {
    readonly kind: string;
    readonly scope: string;
    /** Calendar date, `YYYY-MM-DD`. Defaults to today. */
    readonly on?: string;
  }): ConfigEntry<T> | undefined {
    const on = query.on ?? today();
    const found = this.entries.find(
      (entry) =>
        entry.kind === query.kind &&
        entry.scope === query.scope &&
        (entry.validFrom === null || entry.validFrom <= on) &&
        (entry.validTo === null || on < entry.validTo),
    );
    if (!found) return undefined;
    return {
      kind: found.kind,
      scope: found.scope,
      revision: found.revision,
      payload: found.payload as T,
      publishedAt: found.publishedAt,
    };
  }

  /**
   * Every scope in force for `kind` on a given day.
   *
   * **The counterpart to `get`, for a kind whose *set of scopes* is itself the answer.** Task 29.1
   * is the first such case: legal forms are registered per country (§7.2), so "which countries does
   * the platform operate in" is not a lookup — it is the list of scopes that exist, and a caller
   * cannot ask `get` a question whose subject is what to pass it.
   *
   * Same day-filtering as `get`, and a calendar date for the same NFR-34 reason.
   */
  list<T = Record<string, unknown>>(query: {
    readonly kind: string;
    /** Calendar date, `YYYY-MM-DD`. Defaults to today. */
    readonly on?: string;
  }): ConfigEntry<T>[] {
    const on = query.on ?? today();
    return this.entries
      .filter(
        (entry) =>
          entry.kind === query.kind &&
          (entry.validFrom === null || entry.validFrom <= on) &&
          (entry.validTo === null || on < entry.validTo),
      )
      .map((entry) => ({
        kind: entry.kind,
        scope: entry.scope,
        revision: entry.revision,
        payload: entry.payload as T,
        publishedAt: entry.publishedAt,
      }));
  }

  async poll(): Promise<void> {
    try {
      await this.refreshIfStale();
    } catch (error) {
      // Never rethrown: an unhandled rejection in a timer takes the process down, and a replica
      // serving a slightly stale configuration is better than one that is not serving at all.
      this.logger.error('Configuration poll failed; serving the cached version', error as Error);
    }
  }

  /** Returns true when the cache was rebuilt, which is what the propagation test asserts on. */
  refreshIfStale(): Promise<boolean> {
    const refresh = this.refreshing.then(() => this.rebuildIfStale());
    // The queue continues past a failed refresh; the caller still hears of the failure through `refresh`.
    this.refreshing = refresh.catch(() => undefined);
    return refresh;
  }

  private async rebuildIfStale(): Promise<boolean> {
    // A type argument, not a cast: `DataSource.query` is generic, unlike `QueryRunner.query`.
    const versionRows = await this.dataSource.query<{ version: string }[]>(
      `SELECT version::text AS version FROM config.store_version`,
    );

    const current = BigInt(versionRows[0].version);
    if (current === this.version) return false;

    // Bounds are selected rather than the range, so no daterange parsing is needed on this side.
    // `lower`/`upper` are exact because PostgreSQL canonicalises a daterange to `[)`.
    const rows = await this.dataSource.query<
      {
        kind: string;
        scope: string;
        revision: number;
        payload: Record<string, unknown>;
        valid_from: string | null;
        valid_to: string | null;
        published_at: Date | null;
      }[]
    >(
      `SELECT s.kind, s.scope, v.revision, v.payload,
              lower(s.validity)::text AS valid_from,
              upper(s.validity)::text AS valid_to,
              v.published_at
         FROM config.entry_schedule s
         JOIN config.entry_version  v ON v.id = s.version_id
        ORDER BY s.kind, s.scope, lower(s.validity)`,
    );

    // Rebuilt wholesale rather than patched. The store is twelve artefact kinds, not a data set, so
    // a diff would be a second implementation of correctness for no measurable gain.
    this.entries = rows.map((row) => ({
      kind: row.kind,
      scope: row.scope,
      revision: row.revision,
      payload: row.payload,
      validFrom: row.valid_from,
      validTo: row.valid_to,
      publishedAt: row.published_at,
    }));
    this.version = current;
    return true;
  }
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}
