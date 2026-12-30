import type { MapFault } from './site-standing';

/** One try at drawing a site's map, and what has come of it (tasks 292, 315). */
export interface MapTrial {
  /** Counts the tries, so a new one starts from nothing. */
  readonly attempt: number;
  readonly fault: MapFault | null;
  /** The larger map stands open over the card. */
  readonly larger: boolean;
}

export const MAP_TRIAL_EVENT = {
  FAILED: 'failed',
  TRIED_AGAIN: 'tried_again',
  ENLARGED: 'enlarged',
  CLOSED: 'closed',
} as const;

export type MapTrialEvent =
  | { readonly kind: typeof MAP_TRIAL_EVENT.FAILED; readonly fault: MapFault }
  | { readonly kind: Exclude<(typeof MAP_TRIAL_EVENT)[keyof typeof MAP_TRIAL_EVENT], typeof MAP_TRIAL_EVENT.FAILED> };

export const startingTrial: MapTrial = { attempt: 0, fault: null, larger: false };

/**
 * **A fault closes the larger map**, whichever of the two met it: they are one map to the reader, and the card is where
 * its absence is said and tried again.
 */
export function mapTrialReducer(trial: MapTrial, event: MapTrialEvent): MapTrial {
  switch (event.kind) {
    case MAP_TRIAL_EVENT.FAILED:
      return { ...trial, fault: event.fault, larger: false };
    case MAP_TRIAL_EVENT.TRIED_AGAIN:
      return { ...startingTrial, attempt: trial.attempt + 1 };
    case MAP_TRIAL_EVENT.ENLARGED:
      return { ...trial, larger: true };
    case MAP_TRIAL_EVENT.CLOSED:
      return { ...trial, larger: false };
  }
}
