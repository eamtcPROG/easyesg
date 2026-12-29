import type { RegisteredTaxonomy } from '@api/contracts/taxonomy-registry.port';
import { standingOrdinals, type RowAnswer } from '@api/modules/core/disclosure/domain/standing-rows';
import { RECORD_SITE_ELEMENTS } from '@api/modules/core/disclosure/domain/record-provenance';
import { B1_ELEMENT } from '@api/modules/core/disclosure/models/b1-element.model';

/**
 * Which of a report's B1 site rows exist — the sites an invoice line may belong to (task 38.1; FR-19, FR-33;
 * §12.5.6's task-38.1 row).
 *
 * **The wizard's own rule, asked rather than restated** (`core/disclosure`'s `standingOrdinals`, task 313): a site stands
 * where it is answered, where the period's snapshot gives it and nobody removed it, or where a line already belongs to
 * it. A line's site must be one of those, so the calculator sums over exactly the sites the report discloses — the boundary B1 states. The row a step shows a report with no sites at all is a
 * place to start typing, not a site, and is not one here.
 */

/**
 * The elements on the site axis, in the report's own pinned version. **The axis is B1's address's**, task 180.3's
 * idiom, rather than its key spelled again here — so a release that renamed the axis moves this with it.
 */
export function siteAxisElements(registered: RegisteredTaxonomy): readonly string[] {
  const address = registered.elements.find((element) => element.key === B1_ELEMENT.SITE_ADDRESS);
  const axis = address?.axes[0];
  if (axis === undefined) return [];
  return registered.elements.filter((element) => element.axes.includes(axis)).map((element) => element.key);
}

export function siteRows(input: {
  /** The elements on the site axis (`siteAxisElements`). */
  readonly elements: readonly string[];
  /** What each of them stores, site by site. */
  readonly stored: readonly RowAnswer[];
  /** How many sites the period's snapshot holds — each is a row before anyone answers it. */
  readonly snapshotSites: number;
  /** The sites the report's lines belong to already. */
  readonly withLines: Iterable<number>;
}): ReadonlySet<number> {
  return standingOrdinals({
    stored: input.stored,
    given: new Map(
      RECORD_SITE_ELEMENTS.filter((key) => input.elements.includes(key)).map((key) => [key, input.snapshotSites]),
    ),
    kept: input.withLines,
  });
}
