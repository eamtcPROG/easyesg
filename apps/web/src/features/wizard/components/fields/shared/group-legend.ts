import type { useTranslations } from 'next-intl';
import type { GROUP_MESSAGES } from './step-messages';

/**
 * A repeating group's legend: *Amplasament 2* where nothing names the row, *Amplasament 2 — Orhei* where the report
 * does (task 36.6). In `fields/shared/` because the step reads it for every row and, since task 292, a site's card for
 * its own.
 *
 * **The position stays either way**, which is what makes a repeated name usable: two sites in one
 * city are *Amplasament 1 — Orhei* and *Amplasament 2 — Orhei*. It is the row's place in the list, which moves up when one
 * above it is removed (task 313), and never the ordinal it is stored at.
 *
 * Two catalogue keys rather than one with an empty argument, because a message with a dangling
 * separator is a message the translator cannot fix.
 */
export function groupLegend(
  t: ReturnType<typeof useTranslations<typeof GROUP_MESSAGES>>,
  row: { readonly name: string; readonly position: number; readonly given: string | null },
): string {
  return row.given === null
    ? t('legend', { name: row.name, position: row.position })
    : t('legendNamed', { name: row.name, position: row.position, given: row.given });
}
