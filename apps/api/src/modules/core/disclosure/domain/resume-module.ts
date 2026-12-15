import { scopeAsks, type ReportScope } from '../models/report.model';
import type { DisclosureModuleSummary } from '../models/wizard-step.model';

/**
 * The module a report opens at (task 275.4; `architecture.md` §12.5.6's task-275 row (4)) — task 35.3's rule, which
 * FR-39 and UX-10 settle between them: **where work last happened, else the first incomplete module, else the first**,
 * among the modules the report's scope asks, so a Basic report never opens on one a lowered scope keeps hidden.
 *
 * **Derived from the answers, never stored** (2 Sep 2026): the values carry the position, so a second device sees the
 * same one. The summaries arrive in the standard's order, which is what *first* means here, and the comparison is
 * strict so that a flush stamping two modules alike opens the earlier.
 *
 * **Stated in `apps/web` too** (`resumeModule`, over the module list a screen already holds), as `scopeAsks` is: the
 * api may not import it. A spec pins each side, and a browser journey holds the list's link to the redirecting entry.
 */
export function resumeModuleOf(input: {
  readonly summaries: readonly DisclosureModuleSummary[];
  readonly scope: ReportScope;
}): string | null {
  const asked = input.summaries.filter((summary) => scopeAsks({ scope: input.scope, module: summary.module }));

  let latest: { readonly module: string; readonly at: number } | null = null;
  for (const { module, lastAnsweredAt } of asked) {
    if (lastAnsweredAt !== null && (latest === null || lastAnsweredAt > latest.at)) {
      latest = { module, at: lastAnsweredAt };
    }
  }
  if (latest !== null) return latest.module;

  const incomplete = asked.find((summary) => summary.answered < summary.total);
  return (incomplete ?? asked.at(0))?.module ?? null;
}
