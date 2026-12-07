/**
 * The statement that binds a monitor's waiting requests to the organization bound to the transaction (task 245.1;
 * FR-215 behaviour 3; `architecture.md` §12.5.6's task-245 row (2), (10)). Read by the two writes that can make an
 * organization what a request waits for — its founding and a rename of it — so the two cannot disagree on the rule.
 *
 * `$1` is the organization's name folded (`organizationNameKey`). Which requests are this organization's is the policy's
 * half — `org_relationship_waiting_select` admits only a waiting row addressed to one of its active Organization
 * Administrators — and this statement adds the name, and one request per monitor: where a monitor has two waiting
 * requests that would both bind (two administrators' addresses), the first binds and the other keeps waiting, since one
 * monitor holds one open relationship per client (`org_relationship_open_key`). A monitor already holding an open
 * relationship with the organization binds nothing, and its request keeps waiting (row (2)).
 */
export const BIND_WAITING_REQUESTS = `
  WITH bound AS (SELECT NULLIF(current_setting('app.current_org', true), '')::uuid AS id),
  candidate AS (
    SELECT DISTINCT ON (r.organization_id) r.id
      FROM core.org_relationship r, bound
     WHERE r.related_organization_id IS NULL
       AND r.state = 'pending'
       AND r.kind = 'peer'
       AND r.organization_type = 'monitor'
       AND r.invited_name_key = $1
       AND NOT EXISTS (
             SELECT 1 FROM core.org_relationship o
              WHERE o.organization_id = r.organization_id
                AND o.related_organization_id = bound.id
                AND o.kind = r.kind
                AND o.state IN ('pending', 'active'))
     ORDER BY r.organization_id, r.created_at, r.id
  )
  UPDATE core.org_relationship r
     SET related_organization_id = bound.id,
         client_name = (SELECT name FROM core.organization WHERE id = bound.id),
         updated_at = now()
    FROM candidate, bound
   WHERE r.id = candidate.id
  RETURNING r.id`;
