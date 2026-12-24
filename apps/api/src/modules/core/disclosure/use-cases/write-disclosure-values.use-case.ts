import type { TaxonomyAxis, TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { TAXONOMY_STANDARD } from '@api/modules/platform/taxonomy/constants/taxonomy.constants';
import {
  ComputedFigureNotWritableError,
  ReportNotFoundError,
  TaxonomyVersionUnavailableError,
} from '../errors/report.errors';
import { admittedMembers } from '../domain/admitted-members';
import { basisForPreparationOf } from '../domain/entity-defaults';
import { modulesAskingRow } from '../domain/target-rows';
import { valueRefusal } from '../domain/value-refusal';
import type { DisclosureValueStore } from '../interfaces/disclosure-value-store.interface';
import type { ReportStore } from '../interfaces/report-store.interface';
import type { AxisShapes } from '../interfaces/axis-shape.interface';
import type { OfferedMembers } from '../interfaces/offered-members.interface';
import {
  answeredState,
  type DisclosureValue,
  type DisclosureValueContents,
  type DisclosureValueKey,
} from '../models/disclosure-value.model';
import type { RefusedValue, WriteDisclosureValuesOutcome } from '../models/refused-write.model';
import type {
  DerivationRecalculator,
  Derivations,
} from '../interfaces/derivation.interface';

/** One field's new contents, addressed by the store's natural key. */
export interface DisclosureValueInput extends Omit<DisclosureValueKey, 'reportId'> {
  readonly contents: DisclosureValueContents;
}

export interface WriteDisclosureValuesCommand {
  readonly reportId: string;
  readonly values: readonly DisclosureValueInput[];
}

/**
 * UC-35 — autosave's server half (task 89; FR-37, FR-38, UX-34 … UX-36).
 *
 * **It takes one or more values, and that is the requirement rather than a convenience.** FR-37
 * persists "each field change automatically **on blur or step change**": a blur carries one field, a
 * step change or an offline queue flush (FR-38) carries whatever accumulated. One endpoint that
 * accepts a list serves both, and a per-field endpoint would make the queue flush N round trips on
 * the connection that was just unavailable.
 *
 * **Idempotent because the key is natural, not because a token says so.** §7.3 keys a value by
 * `(report, element, dimension, ordinal)` and the store upserts on it, so FR-38's retry of a queued
 * change writes the same row again rather than a second one. AD-6's idempotency keys exist for
 * effects that leave the system; this effect is a row.
 *
 * **Every element is checked against the report's OWN pinned taxonomy.** A value stored under a key
 * that version does not name is the defect task 34.2's typed facade was built to prevent, one layer
 * down — "a live row under a key nothing reads" — and it would survive every read in this module,
 * because a read walks the taxonomy and would simply never ask for it.
 *
 * **The lock is not checked here.** FR-22 is enforced by the trigger beneath the store, which the
 * repository translates into `ReportNotEditableError` (task 31.3, P-4). A read-then-write check here
 * would be a second copy of the rule. **The trigger reads the report's status as it stands**, so what keeps a period
 * from locking between that and this write's commit is the report being held (`holdReport`, task 302).
 */
export class WriteDisclosureValues {
  constructor(
    private readonly reports: Pick<ReportStore, 'holdReport'>,
    private readonly values: DisclosureValueStore,
    private readonly taxonomy: TaxonomyRegistry,
    private readonly derivations: Derivations,
    private readonly calculator: DerivationRecalculator,
    private readonly axisShapes: AxisShapes,
    private readonly offeredMembers: OfferedMembers,
  ) {}

  async write(command: WriteDisclosureValuesCommand): Promise<WriteDisclosureValuesOutcome> {
    // Held, not only read: what follows is judged by the report's scope and its lock (task 302).
    const report = await this.reports.holdReport({ reportId: command.reportId });
    // RLS makes "not yours" and "not there" one answer (task 31.3).
    if (report === null) throw new ReportNotFoundError();

    const registered = this.taxonomy.taxonomy({
      standard: TAXONOMY_STANDARD.VSME,
      version: report.taxonomyVersion,
    });
    if (registered === null) throw new TaxonomyVersionUnavailableError();

    const known = new Map(registered.elements.map((element) => [element.key, element]));
    const breakdowns = this.axisShapes.breakdownAxes({ standard: registered.standard });
    const targets = this.axisShapes.targetAxes({ standard: registered.standard });
    const offered = this.offeredMembers.offered({ standard: registered.standard });
    // The members each choice domain admits (task 258) — read once per batch, as the version's axes are.
    const domains = admittedMembers({ registered, axisOf: (key) => this.axisOf({ version: report.taxonomyVersion, key }) });
    // The modules a refused value names, for the client to say where the field is — the row's, not the element's, so a
    // refused base year of Scope 1 names C3 and not B3 (task 79.3).
    const modulesOf = (value: Pick<DisclosureValueInput, 'elementKey' | 'dimensionKey'>): readonly string[] => {
      const element = known.get(value.elementKey);
      return element === undefined ? [] : modulesAskingRow({ element, dimensionKey: value.dimensionKey, targets });
    };
    const derivations = this.derivations.all({ standard: TAXONOMY_STANDARD.VSME });
    // What the report's scope asks, and the basis for preparation it states (tasks 78.1, 78.3) — read once per batch.
    const basisForPreparation = basisForPreparationOf({ registered, scope: report.scope });

    // **Each value is judged on its own, and what is admitted is stored** (task 218; §12.5.6's task-218 row (1)). Until
    // then a batch was all-or-nothing about what it named, so the indicator could never say *saved* over half a step —
    // and one answer refused for good held every later one back, since autosave flushes its queue in one request. The
    // indicator's truth is kept by the client instead: a refused value is set aside and reads *failed* (row (3)).
    const refused: RefusedValue[] = [];
    const admitted: DisclosureValueInput[] = [];
    for (const value of command.values) {
      const refusal = valueRefusal({
        value,
        known,
        breakdowns,
        targets,
        derivations,
        domains,
        offered,
        axisOf: (key) => this.axisOf({ version: report.taxonomyVersion, key }),
        scope: report.scope,
        basisForPreparation,
      });
      if (refusal === null) admitted.push(value);
      else refused.push({ key: keyOf(value), modules: modulesOf(value), refusal });
    }

    // **One statement for every admitted value** (task 244; §12.5.6's task-244 row (5)): a flush was an upsert and a read
    // per value. A figure the calculator computed is still the field's refusal, not the report's (task 38.4): the guard
    // declines its row, the rest are stored, and it is named here. A lock or an archived entity raises in the database
    // and refuses the report — thrown from the store, as it was from each write.
    const written = await this.values.writeMany(
      admitted.map((value) => ({
        key: { reportId: command.reportId, ...keyOf(value) },
        // FR-30: an answered zero is a nil return, decided from the value rather than taken from
        // the caller (P-4). See `answeredState` for why it settles both directions.
        contents: { ...value.contents, state: answeredState(value.contents) },
      })),
    );
    const stored: DisclosureValue[] = [...written.stored];
    for (const key of written.computed) {
      const value = admitted.find(
        (candidate) =>
          candidate.elementKey === key.elementKey &&
          candidate.dimensionKey === key.dimensionKey &&
          candidate.ordinal === key.ordinal,
      );
      if (value !== undefined) {
        refused.push({ key: keyOf(value), modules: modulesOf(value), refusal: new ComputedFigureNotWritableError() });
      }
    }

    // Anything a derivation reads may have just moved. Recomputed **after** the batch rather than
    // per value, because a formula's operands can arrive in one request — B8's three turnover inputs
    // do — and recomputing between them would write a rate from a half-applied batch. Over what was
    // stored: a refused value moved nothing.
    // Answered back (task 254): the figure is shown the moment its operand is, not when the step is next read.
    const recomputed =
      stored.length > 0
        ? await this.calculator.recompute({
            reportId: command.reportId,
            standard: TAXONOMY_STANDARD.VSME,
            touched: new Set(stored.map((value) => value.elementKey)),
            members: new Set(stored.map((value) => value.dimensionKey)),
          })
        : [];
    // The modules this write reached (task 62.5): each stored row's, by the row's own modules as a refusal names them.
    const storedModules = [...new Set(stored.flatMap((value) => modulesOf(value)))];
    return { stored, refused, recomputed, taxonomyVersion: report.taxonomyVersion, storedModules };
  }

  private axisOf(input: { readonly version: string; readonly key: string }): TaxonomyAxis | null {
    return this.taxonomy.axis({ standard: TAXONOMY_STANDARD.VSME, ...input });
  }
}

/** One value's key without its report — what a refusal names. */
const keyOf = (value: DisclosureValueInput): RefusedValue['key'] => ({
  elementKey: value.elementKey,
  dimensionKey: value.dimensionKey,
  ordinal: value.ordinal,
});
