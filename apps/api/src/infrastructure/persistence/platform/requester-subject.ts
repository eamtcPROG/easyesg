import type { QueryRunner } from 'typeorm';

/** Whom a ticket is from. */
export interface RequesterSubject {
  /** The ticket was sent signed in, so its address is the account's own. */
  readonly sentSignedIn: boolean;
  readonly accountId: string | null;
  readonly address: string;
}

interface SubjectRow {
  readonly sent_signed_in: boolean;
  readonly account_id: string | null;
  readonly address: string;
}

/**
 * Whom a ticket is from, **as `identity.erase_requester` resolves it**: the account that sent it, else the one registered
 * at the address it was sent from, else the address alone. One copy for the two reads a data-subject request makes — what
 * an erasure would do (task 197) and what an export gives (task 198) — so neither can mean a different person. `null`
 * where no ticket on record carries the reference.
 */
export const requesterSubject = async (runner: QueryRunner, reference: string): Promise<RequesterSubject | null> => {
  const [row] = (await runner.query(
    `SELECT r.account_id IS NOT NULL AS sent_signed_in, a.id AS account_id, lower(coalesce(a.email, r.sender_email)) AS address
       FROM identity.support_request r
       LEFT JOIN identity.account a
              ON CASE WHEN r.account_id IS NULL THEN lower(a.email) = lower(r.sender_email) ELSE a.id = r.account_id END
      WHERE r.reference = $1`,
    [reference],
  )) as (SubjectRow | undefined)[];
  return row === undefined ? null : { sentSignedIn: row.sent_signed_in, accountId: row.account_id, address: row.address };
};
