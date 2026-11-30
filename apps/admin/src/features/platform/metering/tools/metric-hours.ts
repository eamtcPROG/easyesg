const HOUR_MS = 3_600_000;

/**
 * A time the api counts in milliseconds, as the hours A-06 shows (task 69) — to one decimal, so a median of 18 minutes
 * reads 0.3 h rather than nothing, and the CSV's two places stay the file's.
 */
export const metricHours = (ms: number): number => Math.round((ms / HOUR_MS) * 10) / 10;
