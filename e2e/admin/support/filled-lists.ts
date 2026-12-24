import { cleanupHelpSearches, seedReport } from '../../web/support/db';
import { withOwner } from './configuration-schedule';
import { seedHelpSearches } from './help-searches';
import { deleteRuns } from './taxonomy';

/**
 * A row in each console list a fresh stack leaves empty (task 298), for a journey that measures the lists: an empty one
 * draws a sentence where its table goes, and a sentence fits at any width. Written as the owner, since the journeys that
 * make these rows the product's way are the lists' own.
 *
 * **Three rows stay**: a firing, a request for support access and a data-subject request are append-only, refused
 * deletion for the owner too. Each hangs off this run's own organization, operator or ticket, as the ones the lists' own
 * journeys leave do.
 */
export interface FilledLists {
  /** The migration run's id, whose page is an address of its own. */
  readonly runId: string;
}

export async function fillLists(input: {
  readonly mark: string;
  readonly organizationId: string;
  readonly operatorEmail: string;
  /** A support request's reference, which the two records cite. */
  readonly ticket: string;
}): Promise<FilledLists> {
  const { mark, organizationId, operatorEmail, ticket } = input;
  const reportId = await seedReport({ organizationId, name: `Casa Vinului Purcari-Olănești Sud ${mark}`, fiscalYear: 2025 });
  await seedHelpSearches([
    { words: `cum calculez emisiile din energia cumparata ${mark}`, locale: 'ro', matched: 2 },
    { words: `ce fac cu apa din fantana proprie ${mark}`, locale: 'ro', matched: 0 },
  ]);
  return withOwner(async (client) => {
    await client.query(
      `INSERT INTO config.content_fallback (content_key, locale, occurrences) VALUES ($1, 'ru', 1240)`,
      [`help_article/energie-din-surse-regenerabile-${mark}`],
    );
    // Taken back already, so nothing is waiting for the worker and the run's page follows nothing.
    const run = await client.query<{ id: string }>(
      `INSERT INTO config.migration_run
         (standard, from_taxonomy_version, to_taxonomy_version, to_template_version, determination, report_ids,
          requested_by, reverted_at, reverted_by)
       SELECT 'vsme', '2026-02-01', '2026-05-01', '1.3.0', 'compatible', ARRAY[$1::uuid], a.id, now(), a.id
         FROM identity.admin_account a WHERE a.email = $2
       RETURNING id`,
      [reportId, operatorEmail],
    );
    await client.query(
      `INSERT INTO audit.data_subject_request
         (reference, kind, received_on, received_on_tz, fulfilled_on, fulfilled_on_tz, categories, retained)
       VALUES ($1, 'erasure', current_date, 'Europe/Chisinau', current_date, 'Europe/Chisinau',
               ARRAY['profile', 'memberships', 'sessions', 'preferences'], ARRAY['change_history', 'system_audit'])`,
      [ticket],
    );
    await client.query(
      `INSERT INTO audit.support_access_log (entry_kind, requester_id, organization_id, ticket_reference, reason)
       SELECT 'request', a.id, $1, $2, 'Totalul de energie din B3 nu corespunde cu facturile încărcate în calculator.'
         FROM identity.admin_account a WHERE a.email = $3`,
      [organizationId, ticket, operatorEmail],
    );
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [organizationId]);
    await client.query(
      `INSERT INTO audit.metering_event (organization_id, action, quantity, event_key, report_id, rule_key)
       VALUES ($1, 'validation.rule_fired', 3, $2, $3, 'b1-entity-idno')`,
      [organizationId, `validation.rule_fired/${mark}`, reportId],
    );
    await client.query('COMMIT');
    return { runId: run.rows[0].id };
  });
}

/** What `fillLists` wrote and may be deleted. */
export async function cleanupFilledLists(input: { readonly mark: string; readonly runId: string | null }): Promise<void> {
  await cleanupHelpSearches(input.mark);
  await deleteRuns(input.runId === null ? [] : [input.runId]);
  await withOwner((client) =>
    client.query(`DELETE FROM config.content_fallback WHERE content_key LIKE '%' || $1`, [input.mark]),
  );
}
