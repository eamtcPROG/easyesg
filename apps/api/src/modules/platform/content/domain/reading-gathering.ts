/** One row of `config.help_reading` as gathered between two writes: an article, a day, and how many readings it had. */
export interface GatheredReading {
  readonly key: string;
  /** The calendar day in Chișinău, `YYYY-MM-DD`. */
  readonly day: string;
  readonly readings: number;
}

/**
 * The readings since the table was last written (task 230; `architecture.md` §12.5.6's task-230 row (1)) — one count per
 * article and day, so an article a hundred readers opened is one row's count of a hundred, written once. Taken whole:
 * `take` answers what was gathered and starts again, so nothing is written twice. `FallbackGathering`'s shape.
 */
export class ReadingGathering {
  private gathered = new Map<string, Map<string, number>>();

  add(reading: { readonly key: string; readonly day: string }): void {
    const days = this.gathered.get(reading.key) ?? new Map<string, number>();
    days.set(reading.day, (days.get(reading.day) ?? 0) + 1);
    this.gathered.set(reading.key, days);
  }

  take(): GatheredReading[] {
    const taken = this.gathered;
    this.gathered = new Map();
    return [...taken].flatMap(([key, days]) => [...days].map(([day, readings]) => ({ key, day, readings })));
  }
}
