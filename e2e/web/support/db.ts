import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { PASS, pass } from '../../runs-alone';

/**
 * Database access for the browser e2e, mirroring the api e2e's arrangement exactly:
 *
 * - the verification token is read from `audit.outbox_event` **as `esg_worker`** — the only
 *   role permitted to SELECT there (`esg_app` holds INSERT and no SELECT, which is what stands
 *   in for RLS on that table). The raw token exists nowhere else: the token table stores its
 *   SHA-256 (OQ-54).
 * - cleanup runs as the migration owner, because `esg_app` may not DELETE and that is the
 *   point of the grant split.
 *
 * Credentials default to the Compose stack's committed synthetic values, same as
 * `playwright.config.ts`.
 */
const connection = (user: string, password: string) => ({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
  database: process.env.DB_NAME ?? 'esg',
  user,
  password,
});

const asWorker = () =>
  connection(
    process.env.DB_WORKER_USER ?? 'esg_worker',
    process.env.DB_WORKER_PASSWORD ?? 'devonly-worker',
  );

const asOwner = () =>
  connection(
    process.env.DB_MIGRATOR_USER ?? 'esg_migrator',
    process.env.DB_MIGRATOR_PASSWORD ?? 'devonly-migrator',
  );

/** The wire values are pinned on purpose — a renamed event type must break this suite. */
const EMAIL_VERIFICATION_REQUESTED = 'identity.email_verification.requested';
const PASSWORD_RESET_REQUESTED = 'identity.password_reset.requested';

/** Polls the outbox for the raw token a committed request left for `email` — the same
 *  arrangement for both single-use links: the row IS where the token exists (OQ-54). */
async function outboxTokenFor(
  eventType: string,
  email: string,
  timeoutMs: number,
): Promise<string> {
  const client = new Client(asWorker());
  await client.connect();
  try {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const result = await client.query<{ payload: { token?: string } }>(
        `SELECT payload FROM audit.outbox_event
          WHERE event_type = $1 AND payload->>'email' = $2
          ORDER BY occurred_at DESC LIMIT 1`,
        [eventType, email],
      );
      const token = result.rows[0]?.payload.token;
      if (token) return token;
      if (Date.now() > deadline) {
        throw new Error(`No ${eventType} outbox event for ${email} within ${timeoutMs}ms`);
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  } finally {
    await client.end();
  }
}

/** Polls the outbox for the verification token registration committed for `email`. */
export const verificationTokenFor = (email: string, timeoutMs = 15_000): Promise<string> =>
  outboxTokenFor(EMAIL_VERIFICATION_REQUESTED, email, timeoutMs);

/** Polls the outbox for the reset token a reset request committed for `email` (task 21). */
export const passwordResetTokenFor = (email: string, timeoutMs = 15_000): Promise<string> =>
  outboxTokenFor(PASSWORD_RESET_REQUESTED, email, timeoutMs);

/** Removes the accounts and outbox rows a run created (addresses share a unique prefix). */
export async function cleanupAccounts(prefix: string): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query(`DELETE FROM identity.account WHERE email LIKE $1`, [`${prefix}%`]);
    await client.query(`DELETE FROM audit.outbox_event WHERE payload->>'email' LIKE $1`, [
      `${prefix}%`,
    ]);
  } finally {
    await client.end();
  }
}

/**
 * A support request on record, for a suite that needs a ticket to cite — A-07's request must name one since task 77
 * (§12.5.6's task-77 row (9)). Written as the owner rather than through the api so a journey spends no sender's window;
 * the api's own route is the help suite's to drive. Answers its reference.
 */
export async function recordSupportRequest(input: { readonly senderEmail: string }): Promise<string> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const { rows } = await client.query<{ reference: string }>(
      `INSERT INTO identity.support_request (sender_name, sender_email, topic, question, reply_locale)
       VALUES ('Suita e2e', $1, 'access', 'O cerere pentru acces de suport.', 'ro')
       RETURNING reference`,
      [input.senderEmail],
    );
    return rows[0].reference;
  } finally {
    await client.end();
  }
}

/** What S-34 stored for a sender (task 77): the fields the form sent and the reference the screen showed. */
export async function supportRequestsFrom(email: string): Promise<
  {
    readonly reference: string;
    readonly sender_name: string;
    readonly organization_name: string | null;
    readonly topic: string;
    readonly reply_locale: string;
    readonly question: string;
    /** What travels with it (task 236): the report's facts as sent, the role, the interface's language and the browser. */
    readonly report_entity_name: string | null;
    readonly report_fiscal_year: number | null;
    readonly taxonomy_version: string | null;
    readonly factor_set: string | null;
    readonly module_key: string | null;
    readonly member_role: string | null;
    readonly interface_locale: string;
    readonly browser: string | null;
  }[]
> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const { rows } = await client.query<{
      reference: string;
      sender_name: string;
      organization_name: string | null;
      topic: string;
      reply_locale: string;
      question: string;
      report_entity_name: string | null;
      report_fiscal_year: number | null;
      taxonomy_version: string | null;
      factor_set: string | null;
      module_key: string | null;
      member_role: string | null;
      interface_locale: string;
      browser: string | null;
    }>(
      `SELECT reference, sender_name, organization_name, topic, reply_locale, question, report_entity_name,
              report_fiscal_year, taxonomy_version, factor_set, module_key, member_role, interface_locale, browser
         FROM identity.support_request WHERE sender_email = $1 ORDER BY sent_at`,
      [email],
    );
    return rows;
  } finally {
    await client.end();
  }
}

/**
 * Each article's readings over *Asked most this month*'s thirty days — today in Chișinău and the 29 before it (task 230;
 * §12.5.6's task-230 row (3)) — as the api sums them. Read as the owner, as the suite reads every table it checks.
 */
export async function helpReadingCounts(): Promise<Map<string, number>> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const { rows } = await client.query<{ article_key: string; readings: string }>(
      `SELECT article_key, sum(readings)::text AS readings FROM config.help_reading
        WHERE day >= (now() AT TIME ZONE 'Europe/Chisinau')::date - 29
        GROUP BY article_key`,
    );
    return new Map(rows.map((row) => [row.article_key, Number(row.readings)]));
  } finally {
    await client.end();
  }
}

/** S-32's searches whose words end with a run's mark, as recorded (task 232) — oldest first, read as the owner. */
export async function helpSearchesEndingWith(mark: string): Promise<
  { readonly kind: string; readonly words: string; readonly locale: string; readonly matched: number | null }[]
> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const { rows } = await client.query<{ kind: string; words: string; locale: string; matched: number | null }>(
      `SELECT kind, words, locale, matched FROM config.help_search WHERE words LIKE '%' || $1 ORDER BY searched_at, id`,
      [mark],
    );
    return rows;
  } finally {
    await client.end();
  }
}

/** One of S-32's *Others searched for* as the table holds it (task 232). */
export interface HelpSearchChipRow {
  readonly id: string;
  readonly locale: string;
  readonly words: string;
  readonly label: string;
  readonly chosen_at: Date;
}

/**
 * Puts a language's chips to exactly these, as the owner, and answers the ones it replaced — so a journey starts where it
 * means to and puts back what another run or an operator chose (task 232).
 */
export async function replaceHelpSearchChips(
  locale: string,
  chips: readonly Omit<HelpSearchChipRow, 'id' | 'chosen_at'>[] | readonly HelpSearchChipRow[],
): Promise<HelpSearchChipRow[]> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const { rows } = await client.query<HelpSearchChipRow>(
      `DELETE FROM config.help_search_chip WHERE locale = $1 RETURNING id, locale, words, label, chosen_at`,
      [locale],
    );
    for (const [order, chip] of chips.entries()) {
      await client.query(
        `INSERT INTO config.help_search_chip (locale, words, label, chosen_at) VALUES ($1, $2, $3, $4)`,
        [chip.locale, chip.words, chip.label, 'chosen_at' in chip ? chip.chosen_at : new Date(Date.now() + order)],
      );
    }
    return rows;
  } finally {
    await client.end();
  }
}

/** Deletes S-32's searches whose words end with a run's mark (task 232). */
export async function cleanupHelpSearches(mark: string): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query(`DELETE FROM config.help_search WHERE words LIKE '%' || $1`, [mark]);
  } finally {
    await client.end();
  }
}

/** This month's votes on an article — the row S-33's *Did this answer your question?* adds to (task 231) — or `null`. */
export type HelpVoteRow = { readonly yes: number; readonly no: number } | null;

const THIS_VOTE_MONTH = `date_trunc('month', now() AT TIME ZONE 'Europe/Chisinau')::date`;

/** Reads this month's votes on an article as the owner, as the suite reads every table it checks (task 231). */
export async function helpVoteRow(key: string): Promise<HelpVoteRow> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const { rows } = await client.query<{ yes: string; no: string }>(
      `SELECT yes::text, no::text FROM config.help_vote WHERE article_key = $1 AND month = ${THIS_VOTE_MONTH}`,
      [key],
    );
    return rows.length === 0 ? null : { yes: Number(rows[0].yes), no: Number(rows[0].no) };
  } finally {
    await client.end();
  }
}

/** Puts this month's votes on an article to a row — or none — as the owner, so a journey starts and ends where it means to. */
export async function setHelpVoteRow(key: string, row: HelpVoteRow): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query(`DELETE FROM config.help_vote WHERE article_key = $1 AND month = ${THIS_VOTE_MONTH}`, [key]);
    if (row !== null) {
      await client.query(
        `INSERT INTO config.help_vote (article_key, month, yes, no) VALUES ($1, ${THIS_VOTE_MONTH}, $2, $3)`,
        [key, row.yes, row.no],
      );
    }
  } finally {
    await client.end();
  }
}

/** Every support request a run sent or recorded, by its sender's prefix, and the mail each queued (task 77). */
/**
 * The files recorded with the requests sent from `email` (task 237), in the order each request carried them — the name,
 * the kind its bytes were read as, the size and the scan's verdict.
 */
export async function supportAttachmentsFrom(
  email: string,
): Promise<{ readonly file_name: string; readonly kind: string; readonly byte_size: number; readonly verdict: string }[]> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const { rows } = await client.query<{ file_name: string; kind: string; byte_size: number; verdict: string }>(
      `SELECT a.file_name, a.kind, a.byte_size::int AS byte_size, a.verdict
         FROM identity.support_attachment a JOIN identity.support_request r ON r.id = a.request_id
        WHERE r.sender_email = $1 ORDER BY r.sent_at, a.position`,
      [email],
    );
    return rows;
  } finally {
    await client.end();
  }
}

/**
 * Marks a sender's requests as an operator's mark on A-22 does (task 239) — the status, when it changed, and the first
 * answer, which the database keeps as it was first written. A-22's own suite drives the mark through the console; this
 * is S-34's side of it, which reads what the mark left.
 */
export async function markSupportRequestsFrom(input: {
  readonly email: string;
  readonly status: 'open' | 'answered' | 'closed';
}): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query(
      `UPDATE identity.support_request
          SET status = $2, status_changed_at = now(),
              first_answered_at = coalesce(first_answered_at, CASE WHEN $2 = 'answered' THEN now() END)
        WHERE sender_email = $1`,
      [input.email, input.status],
    );
  } finally {
    await client.end();
  }
}

export async function cleanupSupportRequests(prefix: string): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    // A request with files queues their scan instead of its mails (task 237), under a key of its own.
    await client.query(
      `DELETE FROM audit.outbox_event
        WHERE idempotency_key IN (
          SELECT key || id FROM identity.support_request, unnest(ARRAY['support-request/', 'support-attachments/']) AS key
           WHERE sender_email LIKE $1)`,
      [`${prefix}%`],
    );
    await client.query(`DELETE FROM identity.support_request WHERE sender_email LIKE $1`, [`${prefix}%`]);
  } finally {
    await client.end();
  }
}

/**
 * Gives the account at `email` a membership in a fresh organization, and returns the organization's
 * id — §4.3's branch needs one to distinguish "none" from "one", and no route creates either yet
 * (task 29 founds an organization, task 26.2 accepts an invitation).
 *
 * **Bound per organization, in a transaction, and both halves matter.** `set_config(..., true)` is
 * transaction-local, so without a transaction the binding does not reach the next statement; and
 * `identity.membership`'s INSERT policy is a real `WITH CHECK`, so an unbound insert is refused
 * rather than mis-scoped. The organization row itself goes in unbound, through the permissive
 * INSERT policy the tenant root carries for FR-13.
 *
 * **One named object, not three positional arguments** (CLAUDE.md, "Conventions"). It took two
 * `string`s and gained a third when S-16 needed a non-administrator; swapped, the address becomes
 * the organization's name and the membership matches no account, so the helper commits an
 * organization nobody belongs to and reports success. Named fields make that unrepresentable.
 */
export async function grantMembership(input: {
  readonly email: string;
  readonly organizationName: string;
  /**
   * Defaults to Organization Administrator, which is what every caller before task 26.4 wanted.
   * S-16 needs the other two as well: its permission state is what an editor or a viewer sees, and
   * seeding one is the only way to reach it — no route demotes the account you are signed in as.
   */
  readonly role?: 'editor' | 'viewer' | 'organization_administrator';
}): Promise<string> {
  const { email, organizationName, role = 'organization_administrator' } = input;
  const client = new Client(asOwner());
  await client.connect();
  try {
    // The id is generated here rather than taken from `RETURNING`, and that is not a preference.
    // `INSERT ... RETURNING` makes PostgreSQL apply the SELECT policies to the new row — and with
    // no tenant and no account bound, none of them match, so the insert fails with "new row
    // violates row-level security policy" while the WITH CHECK it names is `true`. Measured.
    const organizationId = randomUUID();
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', '', true)`);
    await client.query(
      `INSERT INTO core.organization (id, name, country_code) VALUES ($1, $2, 'MD')`,
      [organizationId, organizationName],
    );
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [organizationId]);
    await client.query(
      `INSERT INTO identity.membership (account_id, organization_id, role)
       SELECT a.id, $2, $3 FROM identity.account a
        WHERE lower(a.email) = lower($1)`,
      [email, organizationId, role],
    );
    await client.query('COMMIT');
    return organizationId;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * Gives an existing account an active membership in an existing organization (task 150) — for a journey that needs
 * two people who can each sign in inside one organization, where `grantMembership` founds a new one every call.
 * Bound to the organization, because `identity.membership`'s `INSERT` policy is the organization's alone; a grant
 * that matched no account is a fixture that did not do what the test believes it did.
 */
export async function addMember(input: {
  readonly email: string;
  readonly organizationId: string;
  readonly role: 'editor' | 'viewer' | 'organization_administrator';
}): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    const added = await client.query(
      `INSERT INTO identity.membership (account_id, organization_id, role)
       SELECT a.id, $2, $3 FROM identity.account a WHERE lower(a.email) = lower($1)`,
      [input.email, input.organizationId, input.role],
    );
    if (added.rowCount !== 1) throw new Error(`addMember matched ${added.rowCount} accounts`);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * Changes what a member may do in one organization, as S-16's role change does (task 197) — for a journey whose member
 * has no session to change it from. Bound to the organization, for `addMember`'s reason, and refused when it matched
 * nobody for the same one.
 */
export async function setMembershipRole(input: {
  readonly email: string;
  readonly organizationId: string;
  readonly role: 'editor' | 'viewer' | 'organization_administrator';
}): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    const changed = await client.query(
      `UPDATE identity.membership m SET role = $3 FROM identity.account a
        WHERE m.account_id = a.id AND lower(a.email) = lower($1) AND m.organization_id = $2 AND m.status = 'active'`,
      [input.email, input.organizationId, input.role],
    );
    if (changed.rowCount !== 1) throw new Error(`setMembershipRole matched ${changed.rowCount} memberships`);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * Withdraws an account's membership in one organization the way S-16's removal does (FR-59) — the row
 * stays and stops granting — so a choice left stale by a removal can be met (task 83.3). Bound to the
 * organization, because `identity.membership`'s `UPDATE` policy is the organization's alone.
 */
export async function removeMembership(input: {
  readonly email: string;
  readonly organizationId: string;
}): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    const removed = await client.query(
      `UPDATE identity.membership m SET status = 'removed', removed_at = now()
         FROM identity.account a
        WHERE m.account_id = a.id AND lower(a.email) = lower($1) AND m.organization_id = $2
          AND m.status = 'active'`,
      [input.email, input.organizationId],
    );
    // A removal that matched nothing is a fixture that did not do what the test believes it did.
    if (removed.rowCount !== 1) throw new Error(`removeMembership matched ${removed.rowCount} rows`);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * Fills `count` seats in an organization with bare accounts holding active memberships (task 142), so
 * S-16's seat region can be reached at and near its ceiling without registering a person per seat.
 *
 * The addresses start with `prefix`, so `cleanupAccounts` with the run's prefix removes them — and the
 * memberships with them, by the cascade from the account. Accounts are unbound (the table carries no
 * RLS); the memberships are inserted with the organization bound, for `grantMembership`'s reason.
 * **Call it once per prefix**: a second call would try to give the same accounts a second membership.
 */
export async function seedSeatHolders(input: {
  readonly organizationId: string;
  readonly prefix: string;
  readonly count: number;
}): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO identity.account (email, locale)
       SELECT $1 || '-seat-' || n || '@example.md', 'ro' FROM generate_series(1, $2::int) AS n`,
      [input.prefix, input.count],
    );
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    await client.query(
      `INSERT INTO identity.membership (account_id, organization_id, role)
       SELECT a.id, $1, 'editor' FROM identity.account a WHERE a.email LIKE $2`,
      [input.organizationId, `${input.prefix}-seat-%@example.md`],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * Removes organizations this run created, by id, cascading their memberships.
 *
 * **It takes ids rather than finding them, and the first draft did not.** A
 * `SELECT ... WHERE name LIKE` here returns nothing: `core.organization` is readable only as the
 * bound tenant or, since task 25.3, to a bound account through the directory policy — and a
 * cleanup routine is neither. It would have deleted nothing and reported success. So the caller
 * keeps what it created, and each row is deleted with itself bound.
 *
 * There is no membership delete and there cannot be: no role holds `DELETE` on that table
 * (task 25.1), so the cascade from the organization is the only way those rows leave.
 */
/**
 * Issues an invitation directly, and returns the raw token the email would have carried.
 *
 * **Seeded rather than driven through `POST /invitations`**, because S-16 does not exist yet
 * (task 26.4) — this suite is S-03's, and its subject is what happens to the person who *receives*
 * an invitation. The api's own suite drives the issuing routes end to end.
 *
 * Bound per organization in a transaction, for `grantMembership`'s two reasons: `set_config(...,
 * true)` is transaction-local, and `invitation_tenant_insert` is a real `WITH CHECK` that refuses
 * an unbound insert rather than mis-scoping it. The token is generated here and stored as its
 * SHA-256, exactly as the api does — the table never holds a usable value (OQ-54, NFR-64).
 */
export async function issueInvitation(input: {
  organizationId: string;
  email: string;
  role?: 'editor' | 'viewer';
  /** Set in the past to seed S-03's expired state without waiting seven days. */
  expiresAt?: Date;
}): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT set_config($1, $2, true)', [
      'app.current_org',
      input.organizationId,
    ]);
    await client.query(
      `INSERT INTO identity.invitation
         (organization_id, invited_email, role, locale, token_hash, expires_at)
       VALUES ($1, $2, $3, 'ro', $4, $5)`,
      [
        input.organizationId,
        input.email,
        input.role ?? 'editor',
        createHash('sha256').update(token, 'utf8').digest(),
        input.expiresAt ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      ],
    );
    await client.query('COMMIT');
    return token;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * Withdraws every outstanding invitation for an address — S-03's revoked state.
 *
 * An UPDATE and not a DELETE, and not by choice: `identity.invitation` has no `DELETE` policy at
 * all, so under `FORCE ROW LEVEL SECURITY` even the owner matches zero rows and the statement
 * reports success while removing nothing (task 26.1's suite records the same finding).
 */
export async function revokeInvitations(organizationId: string, email: string): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT set_config($1, $2, true)', ['app.current_org', organizationId]);
    await client.query(
      `UPDATE identity.invitation SET status='revoked', revoked_at=now(), updated_at=now()
        WHERE invited_email = $1 AND status = 'pending'`,
      [email],
    );
    await client.query('COMMIT');
  } finally {
    await client.end();
  }
}

/**
 * The organizations an account is a member of, by id — for cleaning up what a *journey* created
 * rather than what the suite seeded (task 30.2, S-04).
 *
 * **It binds `app.current_user` and reads `identity.membership`, and neither half is incidental.**
 * `cleanupOrganizations`'s own docblock records that a `SELECT ... WHERE name LIKE` on
 * `core.organization` returns nothing here: the table is readable as the bound tenant, or to a
 * bound account through task 25.3's directory policy, and a cleanup routine holding neither is not
 * an exception — `FORCE ROW LEVEL SECURITY` applies to the owner too. So this asks the question the
 * product asks before any tenant exists, through the policy that answers it
 * (`membership_self_select`), and gets ids the caller can then delete one at a time with each
 * bound.
 *
 * No organization is bound while it runs, which is required rather than tidy: the directory policy
 * is conditioned on exactly that state.
 */
export async function organizationIdsForAccount(email: string): Promise<string[]> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    const account = await client.query<{ id: string }>(
      `SELECT id FROM identity.account WHERE lower(email) = lower($1)`,
      [email],
    );
    if (account.rows.length === 0) {
      await client.query('ROLLBACK');
      return [];
    }
    await client.query(`SELECT set_config('app.current_user', $1, true)`, [account.rows[0].id]);
    const rows = await client.query<{ organization_id: string }>(
      `SELECT organization_id FROM identity.membership WHERE status = 'active'`,
    );
    await client.query('COMMIT');
    return rows.rows.map((row) => row.organization_id);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

export async function cleanupOrganizations(organizationIds: readonly string[]): Promise<void> {
  if (organizationIds.length === 0) return;
  const client = new Client(asOwner());
  await client.connect();
  try {
    for (const organizationId of organizationIds) {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.current_org', $1, true)`, [organizationId]);
      // **Its outbox rows too** (task 167, found by the api's outbox suite): S-16's and the centre's writes hint since
      // task 148, a hint is an outbox row naming the organization, and the outbox carries no foreign key to cascade
      // along (AD-6). Left behind, they are rows `outbox.e2e-spec.ts` re-dispatches as its own. Only this organization's.
      await client.query(`DELETE FROM audit.outbox_event WHERE organization_id = $1`, [organizationId]);
      // **Its calculator runs first** (task 39.2): a run's keys into the report take no `ON DELETE` action — OQ-20
      // retains a run's inputs permanently — so a report a run rests on cannot cascade away. The run tables carry no
      // `DELETE` policy either, so under forced row security even the owner's delete matches nothing and says nothing;
      // `FORCE` is lifted inside this transaction alone, as `apps/api/test/calculator.e2e-spec.ts` lifts it.
      // **And only for an organization that has a run** (task 268): the lift is DDL, the table's strongest lock, which
      // deadlocked a write in the other worker when the suite first ran two at a time. The tenant read policy lets the
      // bound owner see its own runs; an input or a result belongs to a run, so none means nothing to delete. In the
      // together pass a spec with runs is refused here, named, rather than left to deadlock (`e2e/runs-alone.ts`).
      const runs = await client.query<{ any: boolean }>(
        `SELECT EXISTS (SELECT 1 FROM core.calc_run WHERE organization_id = $1) AS any`,
        [organizationId],
      );
      if (runs.rows[0]?.any === true) {
        if (pass() === PASS.TOGETHER) {
          throw new Error(
            `Organization ${organizationId} has calculator runs, and deleting them lifts FORCE on the calculator's ` +
              'tables: name the spec in e2e/runs-alone.ts so it runs in the alone pass.',
          );
        }
        for (const table of ['core.calc_input', 'core.calc_result', 'core.calc_run']) {
          await client.query(`ALTER TABLE ${table} NO FORCE ROW LEVEL SECURITY`);
          await client.query(`DELETE FROM ${table} WHERE organization_id = $1`, [organizationId]);
          await client.query(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
        }
      }
      await client.query(`DELETE FROM core.organization WHERE id = $1`, [organizationId]);
      await client.query('COMMIT');
    }
  } finally {
    await client.end();
  }
}

/**
 * An entity, a period and its report, seeded straight to the database (task 35.1).
 *
 * **The wizard has no way in through the product yet**, which is why this exists: S-06 is task
 * 32.2.2 and blocked, and report creation is task 32.3. A journey that could not reach S-07 could
 * not check the one thing 35.1 delivers — that the steps are navigable and each has a URL that
 * restores it.
 *
 * **The pins are written, not resolved.** A period opened through the API asks the taxonomy registry
 * for them; here they are stated, so the fixture does not depend on which adoption window the
 * calendar happens to be in. A FY2026 period pins `1.3.0` and `2026-05-01` under task 33.3's schedule — the template
 * as EFRAG's own release since task 45.3.
 *
 * **`entity_snapshot_id` is left null.** FR-18's snapshot is taken at period open by the use case,
 * and a browser journey about navigation has no business manufacturing one — the column is nullable
 * precisely because it is the API's to fill.
 */
/** What both fixtures need. `seedReport` returns the report's id; `seedOpenPeriod` returns the
 *  period's, and neither caller sees the other's half. */
export interface SeedReportInput {
  readonly organizationId: string;
  readonly name: string;
  readonly fiscalYear?: number;
  readonly sites?: readonly { readonly name: string; readonly locality: string }[];
  /**
   * FR-21's optional due date, as ISO `YYYY-MM-DD` (task 32.4).
   *
   * S-05's overview is the first journey that needs one: *has the deadline passed* is answerable
   * only against a deadline, and a fixture that could not set one would leave the overdue state
   * reachable in a unit spec and unreachable in a browser. Omitted means a period with no deadline,
   * which is a real and common state.
   */
  readonly dueDate?: string;
  /**
   * The entity archived (FR-20; task 187) — S-05, S-14 and S-39 each answer an archived entity differently from an
   * active one, and the product's own archive is already driven end to end by S-13's journey. Omitted means active.
   */
  readonly archived?: boolean;
  /**
   * The report made with the Comprehensive Module (FR-177; task 79.2) — what a C2 … C9 journey opens on. Raising the
   * scope through the module list is C1's journey, which needs the trail's record of the raise; a slice after it needs
   * only a report whose scope asks its module. Omitted means Basic.
   */
  readonly comprehensive?: boolean;
  /**
   * The two pins the period and its report carry (task 263) — A-04's migration runs move a report off an older version,
   * which a fixture written on the newer one can never be. Omitted means `2026-05-01` with template `1.3.0`, every caller
   * before it.
   */
  readonly pins?: ReportPins;
  /**
   * The entity's activity codes as they are stored, each with its classifier revision — `2:56.10` (task 297). Omitted
   * means none, every caller before it.
   */
  readonly activities?: readonly string[];
}

/** A taxonomy version and the EFRAG template release registered for it, as a period and its report pin them. */
export interface ReportPins {
  readonly taxonomyVersion: string;
  readonly templateVersion: string;
}

const NEWEST_PINS: ReportPins = { taxonomyVersion: '2026-05-01', templateVersion: '1.3.0' };

/**
 * S-06's fixture (task 32.2.2): the report id, as every caller before this task expected.
 *
 * The shape is unchanged deliberately — five suites call this and none of them wants the entity or
 * the period, so widening the return would make every one of them read a field it ignores.
 */
export async function seedReport(input: SeedReportInput): Promise<string> {
  const { reportId } = await seedFiling({ ...input, withReport: true });
  // Non-null by construction: `withReport` is true. Asserted rather than asserted-away, because a
  // fixture that silently returned `null` would fail a journey somewhere far from here.
  if (reportId === null) throw new Error('seedReport: the report was not written');
  return reportId;
}

async function seedFiling(input: {
  readonly organizationId: string;
  readonly name: string;
  readonly fiscalYear?: number;
  /**
   * Sites for the FR-18 snapshot the period takes at open (task 36.2).
   *
   * **The snapshot is what B1's pre-population reads**, never the live entity, so a fixture without
   * one produces a B1 with no defaults and no site rows — which is a legitimate report and the wrong
   * subject for a journey about either. Omitted means exactly that: a period that took no snapshot,
   * which the api tolerates and one case here still uses.
   */
  readonly sites?: readonly { readonly name: string; readonly locality: string }[];
  readonly dueDate?: string;
  readonly archived?: boolean;
  readonly activities?: readonly string[];
  readonly comprehensive?: boolean;
  readonly pins?: ReportPins;
  readonly withReport: boolean;
}): Promise<{
  readonly entityId: string;
  readonly periodId: string;
  readonly reportId: string | null;
}> {
  const {
    organizationId,
    name,
    fiscalYear = 2026,
    sites,
    dueDate,
    archived = false,
    activities = [],
    comprehensive = false,
    pins = NEWEST_PINS,
    withReport,
  } = input;
  const client = new Client(asOwner());
  await client.connect();
  try {
    const entityId = randomUUID();
    const periodId = randomUUID();
    const reportId = randomUUID();
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [organizationId]);
    await client.query(
      // Archived at insert where asked, with the time the CHECK pairs to the status: the period and report below are
      // then a filing opened before the archive, which is the only way one comes to exist (FR-20; task 187).
      `INSERT INTO core.reporting_entity (id, organization_id, name, nace_codes, status, archived_at)
       VALUES ($1, $2, $3, $5, $4, CASE WHEN $4 = 'archived' THEN now() END)`,
      [entityId, organizationId, name, archived ? 'archived' : 'active', activities],
    );
    // The payload is `to_jsonb(row)`'s shape — whatever columns the entity had on the day — which
    // is what the api's reader tolerates by design (task 91.2).
    // Narrowed on `sites` itself: a test on the id it decides does not narrow `sites`, which shipped as a type error
    // nothing reported — Playwright strips types, and lint reports no compiler error (found by task 79.2).
    let snapshotId: string | null = null;
    if (sites !== undefined) {
      snapshotId = randomUUID();
      await client.query(
        `INSERT INTO core.entity_snapshot (id, organization_id, reporting_entity_id, payload)
         VALUES ($1, $2, $3, $4::jsonb)`,
        [
          snapshotId,
          organizationId,
          entityId,
          JSON.stringify({
            id: entityId,
            name,
            legal_form: 'srl',
            nace_codes: ['2:10.71'],
            consolidation_basis: 'individual',
            sites: sites.map((site) => ({ name: site.name, locality: site.locality, country_code: 'MD' })),
          }),
        ],
      );
    }
    await client.query(
      // The zone travels with the date on both boundaries and on the due date, which is the paired
      // `<field>`/`<field>_tz` shape §7.9 requires and the `CHECK` refuses a half of.
      `INSERT INTO core.reporting_period
         (id, organization_id, reporting_entity_id, fiscal_year,
          period_start, period_start_tz, period_end, period_end_tz,
          due_date, due_date_tz,
          template_version, taxonomy_version, entity_snapshot_id)
       VALUES ($1, $2, $3, $4, $5, 'Europe/Chisinau', $6, 'Europe/Chisinau',
               $7, CASE WHEN $7::date IS NULL THEN NULL ELSE 'Europe/Chisinau' END,
               $9, $10, $8)`,
      [
        periodId,
        organizationId,
        entityId,
        fiscalYear,
        `${fiscalYear}-01-01`,
        `${fiscalYear}-12-31`,
        dueDate ?? null,
        snapshotId,
        pins.templateVersion,
        pins.taxonomyVersion,
      ],
    );
    if (withReport) {
      // The scope's two members are the `CHECK`'s own literals, which this fixture writes as the store holds them.
      await client.query(
        `INSERT INTO core.report
           (id, organization_id, reporting_period_id, scope, status, template_version, taxonomy_version)
         VALUES ($1, $2, $3, $4, 'open', $5, $6)`,
        [
          reportId,
          organizationId,
          periodId,
          comprehensive ? 'basic_and_comprehensive' : 'basic',
          pins.templateVersion,
          pins.taxonomyVersion,
        ],
      );
    }
    await client.query('COMMIT');
    return { entityId, periodId, reportId: withReport ? reportId : null };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * The same fixture **without** the report — an entity with one open period, which is what S-06's
 * creation flow needs something to offer (task 32.3).
 *
 * A variant of `seedReport` rather than a copy of it: the entity, the snapshot and the period are
 * the same four inserts, and two copies of them would drift the moment a column is added — which is
 * exactly what `core.reporting_period` gained twice already (the lock at 31.2, the snapshot link at
 * 31.1).
 */
export async function seedOpenPeriod(input: SeedReportInput): Promise<{
  readonly entityId: string;
  readonly periodId: string;
}> {
  const { entityId, periodId } = await seedFiling({ ...input, withReport: false });
  return { entityId, periodId };
}

/**
 * One stored disclosure value, read as the migration owner **with the tenant bound** — RLS is forced
 * on the tenant tables for the owner too, so an unbound read answers nothing rather than everything.
 * `null` where no row exists. What the autosave journey asserts on: the acknowledgement the screen
 * shows is only honest if this row is what it says (NFR-56).
 */
export async function disclosureValueOf(input: {
  readonly organizationId: string;
  readonly reportId: string;
  readonly elementKey: string;
  /**
   * §7.3's second key part (task 36.4). Defaults to `''` — the undimensioned row every caller
   * before B3 wanted — so a breakdown's member row is reachable **and** the undimensioned row a
   * broken breakdown would have written to stays assertable. Reading only `''` is what made the
   * first B3 case claim a property it could not see.
   */
  readonly dimensionKey?: string;
  /**
   * §7.3's third key part (task 36.6). Defaults to `0` — every caller before B5 wanted the only
   * row an undimensioned element has — so a typed axis's second site is reachable, **and** the row
   * a group that ignored its ordinal would have written stays assertable.
   */
  readonly ordinal?: number;
}): Promise<{
  valueNumeric: string | null;
  valueText: string | null;
  /** UX-14's unit as stored (task 91.4) — the half of the answer a bare number cannot carry. */
  unitCode: string | null;
  /** FR-32's reason, which the store pairs to `not_available` alone (task 36.5). */
  notAvailableReason: string | null;
  valueBoolean: boolean | null;
  state: string;
  /** Where the figure came from (task 36.4) — `calculated` from a run, `overridden` by a reporter (task 39.3). */
  origin: string;
  /** A calculated figure's note, or an overridden one's reason (task 38.4). */
  explanation: string | null;
} | null> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    const result = await client.query<{
      value_numeric: string | null;
      value_text: string | null;
      unit_code: string | null;
      not_available_reason: string | null;
      value_boolean: boolean | null;
      state: string;
      origin: string;
      explanation: string | null;
    }>(
      `SELECT value_numeric, value_text, unit_code, not_available_reason, value_boolean, state, origin, explanation
         FROM core.report_disclosure_value
        WHERE report_id = $1 AND element_key = $2 AND dimension_key = $3 AND ordinal = $4`,
      [input.reportId, input.elementKey, input.dimensionKey ?? '', input.ordinal ?? 0],
    );
    await client.query('COMMIT');
    const row = result.rows[0];
    return row === undefined
      ? null
      : {
          valueNumeric: row.value_numeric,
          valueText: row.value_text,
          unitCode: row.unit_code,
          notAvailableReason: row.not_available_reason,
          valueBoolean: row.value_boolean,
          state: row.state,
          origin: row.origin,
          explanation: row.explanation,
        };
  } finally {
    await client.end();
  }
}

/**
 * A prior year for a report that already exists — FR-45's linkage, with something in it (task 36.14).
 *
 * **Built here rather than through the product** because the product cannot: `seedFiling` opens one
 * period per entity, and UC-45's subject is two periods of the *same* entity with the later linked
 * to the earlier. Opening a second period through the API would exercise task 31.1's linkage rather
 * than this task's display, and would put a fixture's correctness inside the thing under test.
 *
 * The prior report is pinned to the **same** taxonomy version as the current one, so every value it
 * holds is `comparable` — task 34.3's other two verdicts are unit-tested against the vocabulary, and
 * contriving a version skew in a browser fixture would test 34.3 rather than the screen.
 */

/**
 * **A value's carried-forward mark, and every field the trail recorded an update to** (task 191; FR-47 item 4, FR-54),
 * in the order written. The trail records a field only where it changed (`core.capture_field_change`), so a confirm
 * that rewrote the value unchanged reads as the mark's clearing and nothing else — which is the whole claim.
 */
export async function carriedTrailOf(input: {
  readonly organizationId: string;
  readonly reportId: string;
  readonly elementKey: string;
}): Promise<{
  readonly carriedForward: boolean;
  readonly updates: readonly { readonly field: string; readonly from: string | null; readonly to: string | null }[];
} | null> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    const value = await client.query<{ id: string; carried_forward: boolean }>(
      `SELECT id, carried_forward
         FROM core.report_disclosure_value
        WHERE report_id = $1 AND element_key = $2 AND dimension_key = '' AND ordinal = 0`,
      [input.reportId, input.elementKey],
    );
    const row = value.rows[0];
    if (row === undefined) {
      await client.query('COMMIT');
      return null;
    }
    const trail = await client.query<{ field_name: string; old_value: string | null; new_value: string | null }>(
      `SELECT field_name, old_value, new_value
         FROM core.field_change
        WHERE table_name = 'core.report_disclosure_value' AND record_id = $1 AND operation = 'UPDATE'
        ORDER BY occurred_at, id`,
      [row.id],
    );
    await client.query('COMMIT');
    return {
      carriedForward: row.carried_forward,
      updates: trail.rows.map((change) => ({ field: change.field_name, from: change.old_value, to: change.new_value })),
    };
  } finally {
    await client.end();
  }
}
export async function seedPriorPeriod(input: {
  readonly organizationId: string;
  readonly reportId: string;
  /** Element key to value — written into the prior year's report, in the text or numeric column. */
  readonly values: Readonly<Record<string, { readonly numeric?: string; readonly text?: string }>>;
}): Promise<{ readonly priorReportId: string }> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);

    const current = await client.query<{ reporting_entity_id: string; fiscal_year: number; period_id: string }>(
      `SELECT p.reporting_entity_id, p.fiscal_year, p.id AS period_id
         FROM core.report r JOIN core.reporting_period p ON p.id = r.reporting_period_id
        WHERE r.id = $1`,
      [input.reportId],
    );
    const { reporting_entity_id: entityId, fiscal_year: year, period_id: periodId } = current.rows[0];
    const priorPeriodId = randomUUID();
    const priorReportId = randomUUID();

    await client.query(
      `INSERT INTO core.reporting_period
         (id, organization_id, reporting_entity_id, fiscal_year,
          period_start, period_start_tz, period_end, period_end_tz,
          template_version, taxonomy_version)
       VALUES ($1, $2, $3, $4, $5, 'Europe/Chisinau', $6, 'Europe/Chisinau', '1.3.0', '2026-05-01')`,
      [priorPeriodId, input.organizationId, entityId, year - 1, `${year - 1}-01-01`, `${year - 1}-12-31`],
    );
    await client.query(
      // The pin is copied from the period, as `ReportStoreRepository.create` does — DR-4's rule
      // that a report never resolves it a second time (task 31.3). A fixture that hard-coded it
      // would be a second place the pin is decided.
      `INSERT INTO core.report
         (id, organization_id, reporting_period_id, scope, status, template_version, taxonomy_version)
       SELECT $1, $2, p.id, 'basic', 'open', p.template_version, p.taxonomy_version
         FROM core.reporting_period p WHERE p.id = $3`,
      [priorReportId, input.organizationId, priorPeriodId],
    );
    // The linkage FR-45 resolves from, set after both exist.
    await client.query(`UPDATE core.reporting_period SET prior_period_id = $2 WHERE id = $1`, [
      periodId,
      priorPeriodId,
    ]);

    for (const [elementKey, value] of Object.entries(input.values)) {
      await client.query(
        `INSERT INTO core.report_disclosure_value
           (organization_id, report_id, element_key, value_numeric, value_text, state)
         VALUES ($1, $2, $3, $4, $5, 'ok')`,
        [input.organizationId, priorReportId, elementKey, value.numeric ?? null, value.text ?? null],
      );
    }
    // **Locked last, and the order is the guard's** (task 34.1's `refuse_locked_write`): a prior
    // year is a filed year, and writing into it while locked is refused by the database — which is
    // what this fixture met on its first run. Values first, then the lock, is also the order the
    // product itself takes.
    await client.query(`UPDATE core.report SET status = 'locked' WHERE id = $1`, [priorReportId]);
    await client.query('COMMIT');
    return { priorReportId };
  } finally {
    await client.end();
  }
}

/**
 * Moves the account at `email` into setup (task 155), so S-36's two steps can be reached by a scan
 * without driving a provider registration through the stub for each one.
 *
 * `holdsPassword: true` leaves the credential and clears the family name — S-36's second step, since
 * an account holding everything setup asks for is not in setup. `false` also removes the credential,
 * which is the first step. The account's status is what S-36 reads, and it reads it from the API, so
 * the session cookie's own copy — still *active* from the sign-in — does not stand in the way.
 */
export async function moveIntoSetup(input: {
  readonly email: string;
  readonly holdsPassword: boolean;
}): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query(
      `UPDATE identity.account SET status = 'awaiting_setup', family_name = NULL
        WHERE lower(email) = lower($1)`,
      [input.email],
    );
    if (!input.holdsPassword) {
      await client.query(
        `DELETE FROM identity.credential c USING identity.account a
          WHERE c.account_id = a.id AND lower(a.email) = lower($1)`,
        [input.email],
      );
    }
  } finally {
    await client.end();
  }
}

/**
 * Removes the credential of the account at `email` (task 155). Done before its confirmation link is
 * followed, that leaves a provider registration's shape where the provider did not assert the address —
 * an unverified row, a live challenge, no password — so S-36's password step on S-02's path can be
 * reached without the provider stub.
 */
export async function dropCredential(input: { readonly email: string }): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query(
      `DELETE FROM identity.credential c USING identity.account a
        WHERE c.account_id = a.id AND lower(a.email) = lower($1)`,
      [input.email],
    );
  } finally {
    await client.end();
  }
}

/**
 * Ends every live session of the account at `email` as a sign-out on another device does (task 160): the
 * row the api judges on each request is revoked, and this browser's cookie is left exactly as it was —
 * the state in which the cookie still names a session the api refuses, which §4.3's branch, every
 * workspace read and S-02's successes must now tell apart from a live one.
 *
 * **It fails when it revoked nothing**, because a revoke that matched no row reads, two steps later, as a
 * product that ignored an ended session rather than as a helper that did not run.
 */
/**
 * An account's export language (task 52.3's `identity.account.export_locale`), set apart from its interface language —
 * S-10 opens in it (182/34; task 43.2), and a journey proving that needs the two to differ.
 */
export async function setExportLocale(input: { readonly email: string; readonly locale: 'ro' | 'en' | 'ru' }): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const result = await client.query(`UPDATE identity.account SET export_locale = $2 WHERE lower(email) = lower($1)`, [
      input.email,
      input.locale,
    ]);
    if ((result.rowCount ?? 0) === 0) throw new Error(`No account to set the export language of: ${input.email}`);
  } finally {
    await client.end();
  }
}

export async function endSessionsOf(input: { readonly email: string }): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const result = await client.query(
      `UPDATE identity.session s
          SET revoked_at = now(), revoked_reason = 'signed_out'
         FROM identity.account a
        WHERE s.account_id = a.id AND lower(a.email) = lower($1) AND s.revoked_at IS NULL`,
      [input.email],
    );
    if ((result.rowCount ?? 0) === 0) throw new Error(`No live session to end for ${input.email}`);
  } finally {
    await client.end();
  }
}

/** How many refresh tokens an account's live sessions hold unspent — one per session, whatever crossed (task 281). */
export async function unspentRefreshTokensOf(input: { readonly email: string }): Promise<number> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const result = await client.query<{ unspent: number }>(
      `SELECT count(*)::int AS unspent
         FROM identity.refresh_token t
         JOIN identity.session s ON s.id = t.session_id
         JOIN identity.account a ON a.id = s.account_id
        WHERE lower(a.email) = lower($1) AND s.revoked_at IS NULL AND t.consumed_at IS NULL`,
      [input.email],
    );
    return result.rows[0]?.unspent ?? 0;
  } finally {
    await client.end();
  }
}

/**
 * Notices in a member's centre, written the way the worker's dispatch writes them (task 50.2.1): each a delivered
 * notice with one in-app delivery to the account, reaching it `minutesAgo` minutes ago, and read already where
 * `read` says so. Returns their ids in the order given.
 *
 * **Seeded, because a journey needs its notices in a known state at once** — read, unread, minutes old — which a
 * producer cannot give it: the suite has run the worker since task 150, and a reminder raised through S-16 does reach
 * a centre (`accelerated-surfaces.spec.ts`), but on the worker's time and only as a fresh unread notice. As `esg_worker`, bound to the
 * organization, because that is the one role that writes the schema and the binding its policies read; the
 * account's id is looked up first as the owner.
 *
 * A notice names no category by default, so it is an invitation's, which has no in-app wording written, and lists
 * under the app's own *Notificare*: the suite tells such notices apart by where each leads, which is why every
 * `deepLink` should differ. **A worded one names its category and parameters** — the reminder's, as its producer
 * raises them — and reads in the category's own words.
 */
export async function seedNotices(input: {
  readonly organizationId: string;
  readonly email: string;
  readonly notices: readonly {
    readonly deepLink: string;
    readonly minutesAgo: number;
    readonly read?: boolean;
    /** A worded category's key, and the parameters its words interpolate (task 50.3); an unworded one when absent. */
    readonly categoryKey?: string;
    readonly params?: Record<string, unknown>;
  }[];
}): Promise<string[]> {
  const owner = new Client(asOwner());
  await owner.connect();
  let accountId: string;
  try {
    const found = await owner.query<{ id: string }>(
      `SELECT id FROM identity.account WHERE lower(email) = lower($1)`,
      [input.email],
    );
    if (!found.rows[0]) throw new Error(`No account for ${input.email} to seed notices for`);
    accountId = found.rows[0].id;
  } finally {
    await owner.end();
  }

  const worker = new Client(asWorker());
  await worker.connect();
  try {
    await worker.query('BEGIN');
    await worker.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    const ids: string[] = [];
    for (const [index, notice] of input.notices.entries()) {
      const id = randomUUID();
      const at = `now() - make_interval(mins => $3::int)`;
      await worker.query(
        // `application` is the tenant app's for every notice this seeds, since the centre it seeds
        // for is that app's (task 165). Literal, like the column's own CHECK: this statement stands
        // in for the store's, and a constant here would hide a rename the database would refuse.
        `INSERT INTO notification.notification
                (id, organization_id, category_key, subject_ref, recipient_scope, deep_link, application,
                 params, state, raised_at, last_raised_at, delivered_at)
         VALUES ($1, $2, $6, $4, 'default', $5, 'web', $7::jsonb, 'delivered', ${at}, ${at}, ${at})`,
        [
          id,
          input.organizationId,
          notice.minutesAgo,
          `e2e-web:${id}:${index}`,
          notice.deepLink,
          notice.categoryKey ?? 'identity.invitation',
          JSON.stringify(notice.params ?? {}),
        ],
      );
      await worker.query(
        `INSERT INTO notification.delivery
                (notification_id, organization_id, recipient_account_id, channel, outcome, dispatched_at, read_at)
         VALUES ($1, $2, $4, 'in_app', 'delivered', ${at}, CASE WHEN $5 THEN ${at} END)`,
        [id, input.organizationId, notice.minutesAgo, accountId, notice.read === true],
      );
      ids.push(id);
    }
    await worker.query('COMMIT');
    return ids;
  } catch (error) {
    await worker.query('ROLLBACK');
    throw error;
  } finally {
    await worker.end();
  }
}

/**
 * Removes the notices seeded for these organizations (task 50.2.1).
 *
 * **`FORCE` is lifted for the one transaction that deletes**, the api e2e's `deleteNotificationsOf` shape: the owner
 * meets no `DELETE` policy on a notice, so a plain `DELETE` removes nothing and says so quietly (`apps/api/CLAUDE.md`).
 * It must run before `cleanupOrganizations` or after — the rows reference the organization by id alone, which is why
 * deleting the organization leaves them behind.
 *
 * **On the notices alone, never on `notification.delivery` too**: the deliveries go by the cascade from their notice.
 * Each lift takes its table's strongest lock, and the worker this suite runs reads a notice and then its deliveries in
 * one transaction, where the centre's read takes them the other way round — so a cleanup holding one table and waiting
 * for the other deadlocks with one of the two, in either order. The cascade's own lock on the deliveries waits for no
 * reader.
 */
export async function cleanupNotifications(organizationIds: readonly string[]): Promise<void> {
  if (organizationIds.length === 0) return;
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`ALTER TABLE notification.notification NO FORCE ROW LEVEL SECURITY`);
    await client.query(`DELETE FROM notification.notification WHERE organization_id = ANY($1::uuid[])`, [
      organizationIds,
    ]);
    // A raised notice's outbox row names users, not an address, so `cleanupAccounts` cannot find it (task 50.3).
    await client.query(`DELETE FROM audit.outbox_event WHERE organization_id = ANY($1::uuid[])`, [organizationIds]);
    await client.query(`ALTER TABLE notification.notification FORCE ROW LEVEL SECURITY`);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * The manual reminders an organization's outbox holds, oldest first (task 50.3) — what S-16's send committed, read
 * as `esg_worker`, the one role that reads the outbox. The outbox is append-only, so the row is there whether or not
 * the worker this suite runs since task 150 has dispatched it yet.
 */
export async function remindersRaisedFor(organizationId: string): Promise<
  { readonly recipientUserIds: readonly string[]; readonly deepLink: string; readonly params: Record<string, unknown> }[]
> {
  const client = new Client(asWorker());
  await client.connect();
  try {
    const rows = await client.query<{ payload: { recipientUserIds: string[]; deepLink: string; params: Record<string, unknown> } }>(
      `SELECT payload FROM audit.outbox_event
        WHERE organization_id = $1 AND payload->>'categoryKey' = 'reporting.manual_reminder'
        ORDER BY occurred_at`,
      [organizationId],
    );
    return rows.rows.map(({ payload }) => ({
      recipientUserIds: payload.recipientUserIds,
      deepLink: payload.deepLink,
      params: payload.params,
    }));
  } finally {
    await client.end();
  }
}

/**
 * How many notices an account's centre has received in one organization — delivered in-app rows (task 150). What a
 * journey waits on before it runs a page's clock to the poll: the worker delivers on its own time, and a poll run
 * before the delivery commits would find nothing and prove nothing. As `esg_worker` bound to the organization, the
 * role and binding the schema's policies read.
 */
export async function inAppDeliveriesTo(input: { readonly organizationId: string; readonly email: string }): Promise<number> {
  // The account is looked up as the owner, as `seedNotices` does: the worker's role reads the notification schema.
  const owner = new Client(asOwner());
  await owner.connect();
  let accountId: string;
  try {
    const found = await owner.query<{ id: string }>(`SELECT id FROM identity.account WHERE lower(email) = lower($1)`, [
      input.email,
    ]);
    if (!found.rows[0]) throw new Error(`No account for ${input.email}`);
    accountId = found.rows[0].id;
  } finally {
    await owner.end();
  }
  const worker = new Client(asWorker());
  await worker.connect();
  try {
    await worker.query('BEGIN');
    await worker.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    const counted = await worker.query<{ count: string }>(
      `SELECT count(*) FROM notification.delivery
        WHERE organization_id = $1 AND recipient_account_id = $2 AND channel = 'in_app' AND outcome = 'delivered'`,
      [input.organizationId, accountId],
    );
    await worker.query('COMMIT');
    return Number(counted.rows[0]?.count ?? 0);
  } finally {
    await worker.end();
  }
}

/**
 * S-09's lines as stored (task 39.1): what a journey checks a blur, a queue drained on reconnection or a monthly form
 * against — the row itself, as `disclosureValueOf` checks a field, so an acknowledgement is held to the commit it
 * claims (NFR-56). The figures cross as text, never through the driver's number parsing.
 */
export async function calcLinesOf(input: {
  readonly organizationId: string;
  readonly reportId: string;
}): Promise<
  {
    readonly siteOrdinal: number;
    readonly sourceKey: string;
    readonly quantity: string | null;
    readonly unitCode: string | null;
    readonly notAvailableReason: string | null;
    readonly monthlyQuantities: (string | null)[] | null;
    readonly overrideTonnes: string | null;
    readonly overrideExplanation: string | null;
  }[]
> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    const result = await client.query<{
      site_ordinal: number;
      source_key: string;
      quantity: string | null;
      unit_code: string | null;
      not_available_reason: string | null;
      monthly_quantities: (string | null)[] | null;
      override_tonnes: string | null;
      override_explanation: string | null;
    }>(
      `SELECT site_ordinal, source_key, quantity::text AS quantity, unit_code, not_available_reason,
              monthly_quantities::text[] AS monthly_quantities, override_tonnes::text AS override_tonnes,
              override_explanation
         FROM core.calc_source WHERE report_id = $1 ORDER BY created_at, id`,
      [input.reportId],
    );
    await client.query('COMMIT');
    return result.rows.map((row) => ({
      siteOrdinal: row.site_ordinal,
      sourceKey: row.source_key,
      quantity: row.quantity,
      unitCode: row.unit_code,
      notAvailableReason: row.not_available_reason,
      monthlyQuantities: row.monthly_quantities,
      overrideTonnes: row.override_tonnes,
      overrideExplanation: row.override_explanation,
    }));
  } finally {
    await client.end();
  }
}

/**
 * One of S-09's lines written straight to the store (task 39.1), for a journey whose subject is how lines are shown
 * rather than how they are entered — the +40% check measures a monthly line's twelve rows without typing them. The id
 * is chosen here, as a client chooses it; the quantity is the months' sum where months are given, the table's own
 * `calc_source_months_total` refusing anything else.
 */
export async function seedCalcLine(input: {
  readonly organizationId: string;
  readonly reportId: string;
  readonly siteOrdinal: number;
  readonly sourceKey: string;
  readonly quantity: string;
  readonly unitCode: string;
  readonly monthlyQuantities?: readonly (string | null)[];
}): Promise<string> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const id = randomUUID();
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    await client.query(
      `INSERT INTO core.calc_source
         (id, organization_id, report_id, site_ordinal, source_key, quantity, unit_code, monthly_quantities)
       VALUES ($1, $2, $3, $4, $5, $6::numeric, $7, $8::numeric[])`,
      [
        id,
        input.organizationId,
        input.reportId,
        input.siteOrdinal,
        input.sourceKey,
        input.quantity,
        input.unitCode,
        input.monthlyQuantities === undefined ? null : [...input.monthlyQuantities],
      ],
    );
    await client.query('COMMIT');
    return id;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * A recorded run written straight to the store (task 39.2), pinned to a revision of the `md` set and carrying the B3
 * figures it stored — for UX-44's journey, whose subject is a report whose latest run used a set that is no longer the
 * one in force, which no ordinary journey can arrange without publishing a correction mid-suite. A revision no artefact
 * holds is a pin that reads as no label, which the notice names as *an earlier set*.
 */
export async function seedCalcRun(input: {
  readonly organizationId: string;
  readonly reportId: string;
  readonly revision: number;
  readonly results: readonly { readonly elementKey: string; readonly tonnesCo2e: string | null }[];
}): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_org', $1, true)`, [input.organizationId]);
    const run = await client.query<{ id: string }>(
      `INSERT INTO core.calc_run (organization_id, report_id, factor_set_country, factor_set_revision)
       VALUES ($1, $2, 'md', $3) RETURNING id`,
      [input.organizationId, input.reportId, input.revision],
    );
    for (const result of input.results) {
      await client.query(
        `INSERT INTO core.calc_result (organization_id, report_id, run_id, element_key, value_numeric)
         VALUES ($1, $2, $3, $4, $5::numeric)`,
        [input.organizationId, input.reportId, run.rows[0]?.id, result.elementKey, result.tonnesCo2e],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

/**
 * Takes away the acceptance the account at `email` gave at registration (task 195), so S-43 can be reached by a scan
 * without driving a provider registration through the stub — the state of every account created before acceptance was
 * recorded. S-43 reads what is owed from the api, and the api client sends any other signed-in address there, so the
 * session needs nothing re-issued.
 */
export async function withdrawLegalAcceptance(input: { readonly email: string }): Promise<void> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query(
      `DELETE FROM identity.legal_acceptance l USING identity.account a
        WHERE l.account_id = a.id AND lower(a.email) = lower($1)`,
      [input.email],
    );
  } finally {
    await client.end();
  }
}

/**
 * The cookie banner's recorded answer behind a browser's cookie (task 223) — the row its id names, read as the owner, so
 * a journey can say what the server kept and whose it is. Null where there is none.
 */
export async function cookieChoiceRecord(
  id: string,
): Promise<{ readonly policyVersion: string; readonly email: string | null } | null> {
  const client = new Client(asOwner());
  await client.connect();
  try {
    const { rows } = await client.query<{ policy_version: string; email: string | null }>(
      `SELECT c.policy_version, a.email
         FROM identity.cookie_choice c LEFT JOIN identity.account a ON a.id = c.account_id
        WHERE c.id = $1`,
      [id],
    );
    return rows[0] ? { policyVersion: rows[0].policy_version, email: rows[0].email } : null;
  } finally {
    await client.end();
  }
}

/** Removes the answers a journey caused, by the ids its browsers held (task 223). */
export async function cleanupCookieChoices(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const client = new Client(asOwner());
  await client.connect();
  try {
    await client.query(`DELETE FROM identity.cookie_choice WHERE id = ANY($1::uuid[])`, [ids]);
  } finally {
    await client.end();
  }
}
