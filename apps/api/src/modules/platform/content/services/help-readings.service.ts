import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  type OnModuleInit,
} from '@nestjs/common';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { calendarDateIn } from '@api/contracts/types/time';
import { HELP_READING_TIMEZONE, HELP_READING_WRITE_INTERVAL_MS } from '../constants/help-reading.constants';
import { ReadingGathering } from '../domain/reading-gathering';
import { HELP_READING_STORE, type HelpReadingStore } from '../interfaces/help-reading-store.interface';

/**
 * S-33's readings, counted (task 230; `architecture.md` §12.5.6's task-230 row (1)) — `ContentFallbackQueue`'s shape.
 *
 * **A reading writes nothing in its own request.** `count` gathers it under today's day in Chișinău and answers at once;
 * the gathered counts are written every interval, one upsert per article and day. **A failed write is logged and its
 * counts dropped**, not kept for the next: a ranking a database outage leaves a few readings short is still a ranking,
 * while counts kept through the outage would be the process's memory paying for it. Written once more before the process
 * stops (`beforeApplicationShutdown`, which runs while the connection is still open).
 */
@Injectable()
export class HelpReadings implements OnModuleInit, BeforeApplicationShutdown {
  private readonly logger = new Logger(HelpReadings.name);
  private readonly gathering = new ReadingGathering();
  private timer?: NodeJS.Timeout;

  constructor(
    @Inject(HELP_READING_STORE) private readonly store: HelpReadingStore,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.write(), HELP_READING_WRITE_INTERVAL_MS);
    this.timer.unref();
  }

  async beforeApplicationShutdown(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.write();
  }

  /** Today in Chișinău, the day a reading counts on. */
  today(): string {
    return calendarDateIn({ instant: this.now(), timezone: HELP_READING_TIMEZONE });
  }

  count(input: { readonly key: string }): void {
    this.gathering.add({ key: input.key, day: this.today() });
  }

  /** Writes what was read since the last write. Public for the suites, which cannot wait out an interval. */
  async write(): Promise<void> {
    const gathered = this.gathering.take();
    if (gathered.length === 0) return;
    try {
      await this.store.record({ gathered });
    } catch (error) {
      this.logger.error(
        `The help centre's readings could not be recorded for ${gathered.length} article-day(s); their counts are dropped`,
        error as Error,
      );
    }
  }

  countedSince(input: { readonly from: string }) {
    return this.store.countedSince(input);
  }
}
