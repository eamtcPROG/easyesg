/** A download's slot as the store holds it: the revision in force and what it says, unread. */
export interface HeldDownload {
  readonly revision: number;
  readonly payload: unknown;
}

/**
 * A `help_download` slot read and published by the platform rather than the seed (task 266; `architecture.md`
 * §12.5.6's task-266 row (2), (b)) — the energy worksheet's, which follows the factor set.
 *
 * **Read from the store's tables, and published with the revision read**: two keepings racing — a worker retrying while
 * a seed runs — would otherwise both read *revision n* and the slower publish over the faster. With the revision named,
 * the slower is refused (`ConfigurationRevisionMismatchError`) and its job retries against what is now in force.
 */
export interface HelpDownloadSlots {
  inForce(input: { readonly key: string }): Promise<HeldDownload | null>;
  publish(input: {
    readonly key: string;
    readonly payload: Record<string, unknown>;
    /** The revision `inForce` answered, or 0 where it answered none. */
    readonly expectedRevision: number;
  }): Promise<{ readonly revision: number }>;
}

export const HELP_DOWNLOAD_SLOTS = Symbol('HELP_DOWNLOAD_SLOTS');
