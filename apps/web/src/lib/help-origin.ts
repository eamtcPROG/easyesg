import { isNamedModule, type NamedModule } from './module-names';

/**
 * Where a reader opened the help from (task 235; `architecture.md` §12.5.6's task-235 row (1)) — the path of the screen
 * the bands' *Help centre* was pressed on, carried as `from` by every link inside the help so the article a reader opens
 * still knows. In `lib/` because the bands' link, outside the help, writes it and the help reads it. **Read only as a path of this app and never followed**: nothing navigates to it, so it cannot send a
 * reader elsewhere; it only says which report and module the reader was working in.
 */
export const HELP_ORIGIN_PARAM = 'from';

/** The longest path read — far past any of this app's own, short enough that an address stays an address. */
const LONGEST_ORIGIN = 512;

/** The help centre's own paths, which name no work: pressed there, the link carries the origin it already has. */
const HELP_PATH = /^\/help(\/|$)/u;

/** A wizard step's path — the report and the segment after it, S-07's module or S-09's calculator. */
const STEP_PATH = /^\/reports\/([0-9a-f-]{36})\/([A-Za-z0-9]+)\/?$/u;

/** S-09's address segment, which is B3's sub-flow (task 39.1). */
const CALCULATOR_SEGMENT = 'calculator';
const CALCULATOR_MODULE = 'B3';

/** The origin the address carries, where it is a path of this app — a leading `/`, never `//` or a backslash. */
export const helpOriginOf = (requested: string | string[] | undefined): string | null => {
  if (typeof requested !== 'string') return null;
  if (requested.length === 0 || requested.length > LONGEST_ORIGIN) return null;
  if (!requested.startsWith('/') || requested.startsWith('//') || requested.includes('\\')) return null;
  return requested;
};

/** The query a link inside the help carries the origin on — nothing where there is none. */
export const helpOriginQuery = (origin: string | null): Partial<Record<typeof HELP_ORIGIN_PARAM, string>> =>
  origin === null ? {} : { [HELP_ORIGIN_PARAM]: origin };

/**
 * The origin the bands' *Help centre* carries from the screen it is pressed on: that screen's path, and none from the
 * help centre itself, whose own links carry the origin on.
 */
export const helpOriginFrom = (pathname: string): string | null =>
  HELP_PATH.test(pathname) ? null : helpOriginOf(pathname);

/** The work an origin names: a wizard step's report and module, or nothing. */
export interface OriginStep {
  readonly reportId: string;
  /** The module, where the release words it — otherwise `null`, and the report alone is named. */
  readonly module: NamedModule | null;
}

/**
 * The report and module a wizard step's path names — S-09's calculator read as B3, and a segment the release does not
 * word as a module read as none (row (1)). Any other path names neither.
 */
export const originStepOf = (origin: string | null): OriginStep | null => {
  const matched = origin === null ? null : STEP_PATH.exec(origin);
  if (matched === null) return null;
  const [, reportId, segment] = matched;
  const code = segment === CALCULATOR_SEGMENT ? CALCULATOR_MODULE : segment;
  return { reportId, module: isNamedModule(code) ? code : null };
};
