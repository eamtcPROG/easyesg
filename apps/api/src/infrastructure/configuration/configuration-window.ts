import type { QueryRunner } from 'typeorm';
import { ConfigurationWindowOverlapError } from './configuration-window-overlap.error';
import { windowLiteral } from './configuration-sql';

/** The published window a revision's own meets: the revision it holds, as the schedule spells it, and whether it is the same one. */
export interface WindowMet {
  readonly revision: number;
  readonly validity: string;
  /** Held as it stands, and so replaced; false where it is an open one the revision starts inside, and so ends. */
  readonly same: boolean;
}

/**
 * The one window in force a revision about to be published replaces or ends, or null where its window is free (task
 * 295; `architecture.md` §12.5.6's task-295 row (4)). Any other overlap is refused, naming the first revision met.
 *
 * **Apart from the publication since task 296**, whose preview asks the same question and changes nothing: one reading
 * of what a window meets, so what an operator is told before confirming is what the publication then does.
 */
export async function windowMet(
  runner: QueryRunner,
  request: {
    readonly kind: string;
    readonly scope: string;
    readonly validFrom: string | null;
    readonly validTo: string | null;
  },
): Promise<WindowMet | null> {
  const window = windowLiteral({ from: request.validFrom, to: request.validTo });
  const met = (await runner.query(
    `SELECT v.revision, s.validity::text AS validity, s.validity = $3::daterange AS same,
            upper_inf(s.validity) AND NOT lower_inf($3::daterange)
              AND (lower_inf(s.validity) OR lower(s.validity) < lower($3::daterange)) AS open_before
       FROM config.entry_schedule s JOIN config.entry_version v ON v.id = s.version_id
      WHERE s.kind = $1 AND s.scope = $2 AND s.validity && $3::daterange
      ORDER BY lower(s.validity) NULLS FIRST`,
    [request.kind, request.scope, window],
  )) as { revision: number; validity: string; same: boolean; open_before: boolean }[];

  if (met.length === 0) return null;
  const [first] = met;
  if (met.length > 1 || !(first.same || first.open_before)) {
    throw new ConfigurationWindowOverlapError({ kind: request.kind, scope: request.scope, revision: first.revision, window });
  }
  return { revision: first.revision, validity: first.validity, same: first.same };
}

/** An open window ended on the day a later revision starts. Its version keeps the number and the window it recorded. */
export async function endWindow(
  runner: QueryRunner,
  input: { readonly kind: string; readonly scope: string; readonly validity: string; readonly on: string | null },
): Promise<void> {
  await runner.query(
    `UPDATE config.entry_schedule SET validity = daterange(lower(validity), $4::date)
      WHERE kind = $1 AND scope = $2 AND validity = $3::daterange`,
    [input.kind, input.scope, input.validity, input.on],
  );
}
