import { REPORT_SCOPE, type ReportScope } from '@easyesg/contracts';
import { NAMED_MODULES, type NamedModule } from '@/lib/module-names';

/**
 * A report S-34 offers a member to name (task 236; `architecture.md` §12.5.6's task-236 row (1) … (3)) — what the select
 * shows, and what *Sent with your message* sets out beside it: the taxonomy version it pins and the factor set its
 * figures use, read by the route as the api will record them.
 */
export interface ContactReport {
  readonly id: string;
  readonly entityName: string;
  readonly fiscalYear: number;
  readonly scope: ReportScope;
  readonly taxonomyVersion: string;
  /** The factor set's label, read on its own after the rest (task 275.2), or `null` where none is readable. */
  readonly factorSet: Promise<string | null>;
}

/** The Basic Module's codes — every report asks them. */
const BASIC_PREFIX = 'B';

const BASIC_SECTIONS: readonly NamedModule[] = NAMED_MODULES.filter((module) => module.startsWith(BASIC_PREFIX));

/**
 * The sections a report's scope asks (row (1)): B1 … B11 for a Basic report, and C1 … C9 beside them for a
 * Comprehensive one — the modules the release names, in the standard's order, as S-07 names them. **One list per scope,
 * the same each call**, so a reader may hand it to an effect's dependencies.
 */
export const sectionsOf = (scope: ReportScope): readonly NamedModule[] =>
  scope === REPORT_SCOPE.BASIC_AND_COMPREHENSIVE ? NAMED_MODULES : BASIC_SECTIONS;
