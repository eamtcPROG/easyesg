import type { SiteLines } from '@api/contracts/site-lines.port';
import type { RegisteredTaxonomy, TaxonomyRegistry } from '@api/contracts/taxonomy-registry.port';
import { TAXONOMY_STANDARD } from '@api/modules/platform/taxonomy/constants/taxonomy.constants';
import { valuesToClear, type RowAddress } from '../domain/removed-row';
import {
  ReportNotFoundError,
  SiteHasLinesError,
  TaxonomyVersionUnavailableError,
  UnknownDisclosureDimensionError,
} from '../errors/report.errors';
import type { AxisShapes } from '../interfaces/axis-shape.interface';
import type { DerivationRecalculator, Derivations } from '../interfaces/derivation.interface';
import type { DisclosureValueStore } from '../interfaces/disclosure-value-store.interface';
import type { ReportStore } from '../interfaces/report-store.interface';
import { B1_ELEMENT } from '../models/b1-element.model';
import { DISCLOSURE_STATE, type DisclosureValue, type DisclosureValueContents } from '../models/disclosure-value.model';
import type { ReadWizardStep } from './read-wizard-step.use-case';

export interface RemoveDisclosureRowCommand {
  readonly reportId: string;
  readonly row: RowAddress;
}

/** What an emptied field stores: nothing, which is a decision the company record's default does not undo (task 91.2). */
const NOTHING: DisclosureValueContents = {
  valueNumeric: null,
  valueText: null,
  valueBoolean: null,
  valueDate: null,
  unitCode: null,
  state: DISCLOSURE_STATE.OK,
  notAvailableReason: null,
  carriedForward: false,
};

/**
 * A row taken out of a list the reporter adds to (task 313; FR-27, FR-33; §12.5.6's task-313 row).
 *
 * **Its own act rather than a run of emptied fields**, because the browser holds one step and a row lies across several:
 * a site emptied in B1 alone would keep its area in B5 and stand there with no address. The server knows every field the
 * row reaches, and either all of them are emptied or none.
 *
 * **A site its invoice lines belong to is refused** (FR-33 behaviour 4): the lines would be summed over a site the report
 * no longer lists, and deleting them unasked would lose bills nobody chose to lose.
 *
 * What the row held is emptied, never deleted (`domain/removed-row.ts`), so the report's history says what was removed
 * and by whom. The lock and the archive are the database's to refuse, as for every write of an answer; the report is
 * held first for `WriteDisclosureValues`' reason (task 302).
 */
export class RemoveDisclosureRow {
  constructor(
    private readonly reports: Pick<ReportStore, 'holdReport'>,
    private readonly values: Pick<DisclosureValueStore, 'forReport' | 'writeMany'>,
    private readonly taxonomy: TaxonomyRegistry,
    private readonly derivations: Derivations,
    private readonly recalculator: DerivationRecalculator,
    private readonly axisShapes: Pick<AxisShapes, 'classificationAxes'>,
    private readonly reads: Pick<ReadWizardStep, 'recordDefaults'>,
    private readonly siteLines: SiteLines,
  ) {}

  async execute(command: RemoveDisclosureRowCommand): Promise<{
    readonly stored: readonly DisclosureValue[];
    readonly recomputed: readonly DisclosureValue[];
  }> {
    const { reportId, row } = command;
    const report = await this.reports.holdReport({ reportId });
    if (report === null) throw new ReportNotFoundError();
    const standard = TAXONOMY_STANDARD.VSME;
    const registered = this.taxonomy.taxonomy({ standard, version: report.taxonomyVersion });
    if (registered === null) throw new TaxonomyVersionUnavailableError();
    if (!this.addressesARow({ registered, row })) throw new UnknownDisclosureDimensionError();

    const siteElement = registered.elements.find((element) => element.key === B1_ELEMENT.SITE_ADDRESS);
    if (row.ordinal !== undefined && siteElement?.axes.includes(row.axis) === true) {
      const withLines = await this.siteLines.sitesWithLines({ reportId });
      if (withLines.includes(row.ordinal)) throw new SiteHasLinesError();
    }

    const keys = valuesToClear({
      row,
      elements: registered.elements,
      stored: await this.values.forReport({ reportId }),
      given: await this.reads.recordDefaults({ reportId }),
      derived: new Set(this.derivations.all({ standard }).keys()),
    });
    if (keys.length === 0) return { stored: [], recomputed: [] };

    const { stored } = await this.values.writeMany(keys.map((key) => ({ key: { reportId, ...key }, contents: NOTHING })));
    const recomputed = await this.recalculator.recompute({
      reportId,
      standard,
      touched: new Set(stored.map((value) => value.elementKey)),
      members: new Set(stored.map((value) => value.dimensionKey)),
    });
    return { stored, recomputed };
  }

  /**
   * Whether the address names a list a reporter adds rows to, in the way that list's rows are named. A list whose rows
   * the standard fixes — the emission scopes' years, a breakdown's columns — has none to remove.
   */
  private addressesARow(input: { readonly registered: RegisteredTaxonomy; readonly row: RowAddress }): boolean {
    const { registered, row } = input;
    if (!registered.elements.some((element) => element.axes.includes(row.axis))) return false;
    if (row.member !== undefined) {
      return this.axisShapes.classificationAxes({ standard: registered.standard }).has(row.axis);
    }
    const axis = this.taxonomy.axis({ standard: registered.standard, version: registered.version, key: row.axis });
    return axis?.typed === true;
  }
}
