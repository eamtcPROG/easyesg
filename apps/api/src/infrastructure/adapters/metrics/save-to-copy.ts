/**
 * The shared-figures copy's two instruments: what one observation is, and the series each lands in (task 249; NFR-111,
 * FR-229 behaviour 5; §12.5.6's task-249 row (6)).
 *
 * **Declared once for two readers that cannot import it**, `RAISE_TO_DISPATCH`'s reason: the adapter writes the series
 * by these names, and the recording rules in `infra/compose/prometheus` read them. `save-to-copy.spec.ts` holds the
 * rules to them.
 */
export const SAVE_TO_COPY = {
  /** The histogram's name as Prometheus stores it; the exporter appends no unit, so `_seconds` is spelled here. */
  name: 'easyesg_monitor_save_to_copy_seconds',
  unit: 's',
  description:
    'Seconds from a change that made a monitor’s shared copy stale to the copy brought in step, one observation per job.',
  /**
   * Upper bounds, in seconds. **10 is NFR-111's threshold, exactly**, so the share within it is a count, not an
   * interpolation; fine below it, where a copy lands a poll or two after the save, and coarse above it.
   */
  buckets: [0.5, 1, 2, 3, 5, 7.5, 10, 15, 20, 30, 60, 120, 300, 900, 3600],
} as const;

/** NFR-111's bound on the 95th percentile, in the histogram's unit. */
export const NFR_111_THRESHOLD_SECONDS = 10;

/**
 * The night's finding (FR-229 behaviour 5): how many shared reports' copies disagreed with their source, set once a night
 * and read until the next. **A gauge, not a counter**: each night's check is the whole answer, not an increment.
 */
export const COPY_DISAGREEMENTS = {
  name: 'easyesg_monitor_shared_copy_disagreements',
  description: 'Shared reports whose monitor copy disagreed with the client’s report at the last nightly check.',
} as const;
