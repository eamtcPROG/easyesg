import type { MigrationInterface, QueryRunner } from 'typeorm';

/** An erasure is under way on this transaction: `identity.erase_requester` binds the address first and clears it last. */
const UNDER_WAY = `NULLIF(current_setting('app.erasing_address', true), '') IS NOT NULL`;
/** The account being erased, or null where the request's address holds none. */
const ACCOUNT = `NULLIF(current_setting('app.erasing_account', true), '')::uuid`;
/** The address being erased, in the case every one of these columns is compared in. */
const ADDRESS = `NULLIF(current_setting('app.erasing_address', true), '')`;

/** What the function's owner may do, table by table, and only while an erasure is under way (row (6)). */
const POLICIES: ReadonlyArray<{ readonly table: string; readonly name: string; readonly rule: string }> = [
  { table: 'identity.membership', name: 'membership_erasure_select', rule: `FOR SELECT TO esg_migrator USING (${UNDER_WAY})` },
  {
    table: 'identity.invitation',
    name: 'invitation_erasure_select',
    rule: `FOR SELECT TO esg_migrator USING (lower(invited_email) = ${ADDRESS})`,
  },
  {
    table: 'identity.invitation',
    name: 'invitation_erasure_delete',
    rule: `FOR DELETE TO esg_migrator USING (lower(invited_email) = ${ADDRESS})`,
  },
  {
    table: 'core.advisor_staff_scope',
    name: 'advisor_staff_scope_erasure_select',
    rule: `FOR SELECT TO esg_migrator USING (account_id = ${ACCOUNT})`,
  },
  {
    table: 'core.advisor_staff_scope',
    name: 'advisor_staff_scope_erasure_delete',
    rule: `FOR DELETE TO esg_migrator USING (account_id = ${ACCOUNT})`,
  },
  {
    table: 'core.monitor_officer_limit',
    name: 'monitor_officer_limit_erasure_select',
    rule: `FOR SELECT TO esg_migrator USING (account_id = ${ACCOUNT})`,
  },
  {
    table: 'core.monitor_officer_limit',
    name: 'monitor_officer_limit_erasure_delete',
    rule: `FOR DELETE TO esg_migrator USING (account_id = ${ACCOUNT})`,
  },
  // The read is not narrowed to the address: PostgreSQL holds an updated row to it too, and the update clears the address.
  {
    table: 'core.org_relationship',
    name: 'org_relationship_erasure_select',
    rule: `FOR SELECT TO esg_migrator USING (${UNDER_WAY})`,
  },
  {
    table: 'core.org_relationship',
    name: 'org_relationship_erasure_delete',
    rule: `FOR DELETE TO esg_migrator USING (related_organization_id IS NULL AND lower(invited_email) = ${ADDRESS})`,
  },
  {
    table: 'core.org_relationship',
    name: 'org_relationship_erasure_update',
    rule: `FOR UPDATE TO esg_migrator
      USING (related_organization_id IS NOT NULL AND lower(invited_email) = ${ADDRESS})
      WITH CHECK (related_organization_id IS NOT NULL AND invited_email IS NULL AND invited_name_key IS NULL)`,
  },
  // Nor is this one: whether a notice has another recipient is another person's delivery, read and never deleted.
  {
    table: 'notification.delivery',
    name: 'delivery_erasure_select',
    rule: `FOR SELECT TO esg_migrator USING (${UNDER_WAY})`,
  },
  {
    table: 'notification.delivery',
    name: 'delivery_erasure_delete',
    rule: `FOR DELETE TO esg_migrator USING (recipient_account_id = ${ACCOUNT} OR lower(recipient_address) = ${ADDRESS})`,
  },
  {
    table: 'notification.notification',
    name: 'notification_erasure_select',
    rule: `FOR SELECT TO esg_migrator USING (${UNDER_WAY})`,
  },
  {
    table: 'notification.notification',
    name: 'notification_erasure_delete',
    rule: `FOR DELETE TO esg_migrator
      USING (${UNDER_WAY} AND NOT EXISTS (SELECT 1 FROM notification.delivery d WHERE d.notification_id = notification.id))`,
  },
];

/**
 * The erasure of a requester's account data, `identity.erase_requester` (task 197; NFR-28, NFR-29, FR-207;
 * `architecture.md` §12.5.6's task-197 row).
 *
 * **It takes a ticket's reference and nothing else** (row (2)), and finds the person itself: the account that sent the
 * request, or the one registered at the address it was sent from, or — where there is none — the address alone. So no
 * caller, and no defect above the database, can aim it at anyone who did not write to support.
 *
 * **It refuses before it removes** (row (1)). Where the person is an organization's only active Organization
 * Administrator and somebody else is an active member, it answers those organizations and changes nothing; an
 * organization whose only member they are does not hold it back. A ticket that names no request answers no row.
 *
 * **What goes** (rows (3), (4)): the account, and with it by its foreign keys the credential, tokens, sessions, sign-in
 * identities, second factor, saved articles, legal acceptances and memberships; what is keyed to it with no foreign key
 * — its notification preferences, its clients at an advisor and at a monitor; its notification deliveries, by the
 * account and by its address, and a notice left with no recipient; and the address's own traces — an invitation, a
 * monitor's request still waiting for a company or the address kept on one since matched, the outgoing queue's rows and
 * the list of dead mailboxes. Nothing here updates or deletes an append-only row, a fiscal document or a report.
 *
 * **The queue's rows are found by the address in their payload**, all but an operator's console invitation, which is the
 * console's account and not this one's. Their idempotency keys are answered, because each is also a finished job's id
 * in the queue, where the worker removes them (row (5)).
 *
 * **`SECURITY DEFINER`, and the owner is under row security** (row (6)): the tenant tables force it, so each policy
 * below lets `esg_migrator` reach the subject's rows while `app.erasing_address` is bound, which this function alone
 * does, for its own transaction. The deletes are narrowed to the subject a second time there, so a predicate lost from
 * the function below removes nobody else. `app.current_user` is left as it is — unbound — so the change trail says an
 * erasure removed the memberships and names nobody for it.
 *
 * **`esg_admin_ro` reads three more tables, by column**, for the console's account of what will go and what is kept.
 */
export class RequesterErasure1796860800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const { table, name, rule } of POLICIES) {
      await queryRunner.query(`CREATE POLICY ${name} ON ${table} ${rule}`);
    }

    await queryRunner.query(`
      CREATE FUNCTION identity.erase_requester(ticket text)
        RETURNS TABLE (held_back_by uuid[], forgotten_jobs text[])
        LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $fn$
      DECLARE
        sender  uuid;
        person  uuid;
        address text;
        notices uuid[];
      BEGIN
        SELECT r.account_id, lower(r.sender_email) INTO sender, address
          FROM identity.support_request r
         WHERE r.reference = ticket;
        IF NOT FOUND THEN
          RETURN;
        END IF;

        -- The account that sent it, else the one registered at the address. An account's address never changes.
        SELECT a.id INTO person
          FROM identity.account a
         WHERE CASE WHEN sender IS NULL THEN lower(a.email) = address ELSE a.id = sender END;
        IF person IS NOT NULL THEN
          SELECT lower(a.email) INTO address FROM identity.account a WHERE a.id = person;
        END IF;

        PERFORM set_config('app.erasing_account', coalesce(person::text, ''), true);
        PERFORM set_config('app.erasing_address', address, true);

        held_back_by := ARRAY(
          SELECT m.organization_id
            FROM identity.membership m
           WHERE m.account_id = person AND m.status = 'active' AND m.role = 'organization_administrator'
             AND EXISTS (SELECT 1 FROM identity.membership o
                          WHERE o.organization_id = m.organization_id AND o.account_id <> person AND o.status = 'active')
             AND NOT EXISTS (SELECT 1 FROM identity.membership o
                              WHERE o.organization_id = m.organization_id AND o.account_id <> person
                                AND o.status = 'active' AND o.role = 'organization_administrator')
           ORDER BY m.organization_id);
        forgotten_jobs := '{}';

        IF cardinality(held_back_by) = 0 THEN
          WITH gone AS (
            DELETE FROM notification.delivery d
             WHERE d.recipient_account_id = person OR lower(d.recipient_address) = address
            RETURNING d.notification_id
          )
          SELECT array_agg(DISTINCT g.notification_id) INTO notices FROM gone g;
          DELETE FROM notification.notification n
           WHERE n.id = ANY(notices)
             AND NOT EXISTS (SELECT 1 FROM notification.delivery d WHERE d.notification_id = n.id);
          DELETE FROM notification.preference p WHERE p.account_id = person;
          DELETE FROM notification.suppressed_address s WHERE s.address_key = address;

          DELETE FROM core.advisor_staff_scope s WHERE s.account_id = person;
          DELETE FROM core.monitor_officer_limit l WHERE l.account_id = person;
          DELETE FROM identity.invitation i WHERE lower(i.invited_email) = address;
          DELETE FROM core.org_relationship r WHERE r.related_organization_id IS NULL AND lower(r.invited_email) = address;
          UPDATE core.org_relationship r
             SET invited_email = NULL, invited_name_key = NULL
           WHERE r.related_organization_id IS NOT NULL AND lower(r.invited_email) = address;

          WITH gone AS (
            DELETE FROM audit.outbox_event e
             WHERE lower(e.payload ->> 'email') = address AND e.event_type <> 'platform.admin_invitation.issued'
            RETURNING e.idempotency_key
          )
          SELECT coalesce(array_agg(g.idempotency_key), '{}') INTO forgotten_jobs FROM gone g;

          DELETE FROM identity.account a WHERE a.id = person;
        END IF;

        PERFORM set_config('app.erasing_account', '', true);
        PERFORM set_config('app.erasing_address', '', true);
        RETURN NEXT;
      END
      $fn$
    `);
    await queryRunner.query(`REVOKE ALL ON FUNCTION identity.erase_requester(text) FROM PUBLIC`);
    await queryRunner.query(`GRANT EXECUTE ON FUNCTION identity.erase_requester(text) TO esg_app`);

    await queryRunner.query(
      `GRANT SELECT (reference, account_id, sender_email) ON identity.support_request TO esg_admin_ro`,
    );
    await queryRunner.query(`GRANT SELECT (organization_id, invited_email) ON identity.invitation TO esg_admin_ro`);
    await queryRunner.query(`GRANT SELECT (officer_account_id) ON audit.monitor_report_opening TO esg_admin_ro`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`REVOKE SELECT (officer_account_id) ON audit.monitor_report_opening FROM esg_admin_ro`);
    await queryRunner.query(`REVOKE SELECT (organization_id, invited_email) ON identity.invitation FROM esg_admin_ro`);
    await queryRunner.query(
      `REVOKE SELECT (reference, account_id, sender_email) ON identity.support_request FROM esg_admin_ro`,
    );
    await queryRunner.query(`DROP FUNCTION identity.erase_requester(text)`);
    for (const { table, name } of POLICIES) {
      await queryRunner.query(`DROP POLICY ${name} ON ${table}`);
    }
  }
}
