/**
 * The factor set the energy worksheet computes with, and the event that says it may have moved (task 266;
 * `architecture.md` §12.5.6's task-266 row (1), (a)).
 *
 * **In `contracts/` because two contexts meet here**: `core/calculator` owns the set and reads its payload, and
 * `platform/content` writes S-32's worksheet from it — the worksheet's keeping reaches the calculator through this port
 * and nothing else, as support's request reaches a report's factor set through `report-context.port.ts`.
 *
 * **The latest window, not the set in force today** (row (1)): the schedule window of the country's set that starts
 * latest, an open start counting earliest. A worksheet downloaded in December for the year to come computes with the
 * set published for it, and the answer moves only when a publication or a revert moves the schedule — never with the
 * calendar, so no job has to watch the date.
 */

/**
 * Written on the publication's own transaction whenever the schedule of an `emission_factor_set` slot changes — a
 * publication, into an empty window or over an occupied one, a reviewed set, a window opened and a revert (row (a)).
 * `calculator.factor_set_replaced` is not enough for it: a publication into an empty window replaces nothing, and that
 * is A-05's way of publishing next year's set.
 */
export const FACTOR_SET_CHANGED = 'calculator.factor_set_changed';

/** The event's payload: which country's set moved. Validated by the handler that reads it, as every job payload is. */
export interface FactorSetChanged {
  readonly scope: string;
}

/** One unit a source may be entered in, and the MWh one of it amounts to, as a decimal string. */
export interface LatestFactorUnit {
  readonly code: string;
  readonly megawattHours: string;
}

/** One source of the set, as the worksheet lays it out: in the order the set publishes its sources and their units. */
export interface LatestFactorSource {
  /** The source's key — `natural_gas` — and the catalogue path its name resolves by. */
  readonly key: string;
  /** The GHG scope its emissions count toward — the calculator's own vocabulary, read and validated there. */
  readonly ghgScope: string;
  /** Tonnes of CO₂-equivalent per MWh, as a decimal string. */
  readonly emissionFactor: string;
  readonly units: readonly LatestFactorUnit[];
  /** Where the factor comes from — an external authority's citation, printed as it was published. */
  readonly reference: string;
}

/** The latest window's set: its country, its revision and the label an operator gave it, and its sources. */
export interface LatestFactorSet {
  readonly country: string;
  readonly revision: number;
  readonly label: string;
  readonly sources: readonly LatestFactorSource[];
}

export interface LatestFactorSets {
  /**
   * The country's latest window's set, read from the store's tables rather than a replica's cache — the handler runs
   * moments after the publication that moved it — or `null` where the country has no readable set.
   */
  latest(input: { readonly country: string }): Promise<LatestFactorSet | null>;
}

export const LATEST_FACTOR_SETS = Symbol('LATEST_FACTOR_SETS');
