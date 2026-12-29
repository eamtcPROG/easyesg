/**
 * Which of a report's B1 sites its invoice lines belong to (task 313; §12.5.6's task-313 row (1), (3)).
 *
 * **A port because the site rows are `core/disclosure`'s and the lines are `core/calculator`'s**, and the calculator
 * reads the disclosure's rows: a direct import back would close a cycle between the two modules. The wizard asks it so
 * that a site emptied by hand still stands while lines belong to it, and the removal asks it before it refuses one.
 */
export interface SiteLines {
  /** The site ordinals at least one line of the report names, in order. */
  sitesWithLines(query: { readonly reportId: string }): Promise<readonly number[]>;
}

export const SITE_LINES = Symbol('SITE_LINES');
