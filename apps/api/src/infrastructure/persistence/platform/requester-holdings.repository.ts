import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { MEMBERSHIP_ROLE, MEMBERSHIP_STATUS } from '@api/modules/identity/membership/models/membership.model';
import { ADMIN_INVITATION_ISSUED } from '@api/modules/platform/admin/constants/admin-invitation.constants';
import { auditSubject } from '@api/modules/platform/audit/models/audit-action.model';
import { ACQUISITION_PURPOSE } from '@api/modules/platform/support-access/models/support-access-log.model';
import type {
  RequesterHoldingsRead,
  RequesterHoldingsReader,
} from '@api/modules/platform/support/interfaces/requester-holdings.interface';
import {
  PERSONAL_DATA_CATEGORY,
  type PersonalDataCategory,
} from '@api/modules/platform/support/models/data-subject-request.model';
import type { RequesterHoldings } from '@api/modules/platform/support/models/requester-erasure.model';
import { AdminReadOnly } from '../admin-readonly';
import { collated } from '../collation';

interface SubjectRow {
  readonly sent_signed_in: boolean;
  readonly account_id: string | null;
  readonly address: string;
}

interface OrganizationRow {
  readonly name: string;
  readonly administered: boolean;
  readonly has_other_members: boolean;
  readonly has_other_administrators: boolean;
}

/**
 * Whom the ticket is from, **as `identity.erase_requester` resolves it**: the account that sent it, else the one
 * registered at the address it was sent from, else the address alone.
 */
const SUBJECT = `
  SELECT r.account_id IS NOT NULL AS sent_signed_in, a.id AS account_id, lower(coalesce(a.email, r.sender_email)) AS address
    FROM identity.support_request r
    LEFT JOIN identity.account a
           ON CASE WHEN r.account_id IS NULL THEN lower(a.email) = lower(r.sender_email) ELSE a.id = r.account_id END
   WHERE r.reference = $1`;

const ORGANIZATIONS = `
  SELECT o.name,
         m.role = '${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}' AS administered,
         EXISTS (SELECT 1 FROM identity.membership n
                  WHERE n.organization_id = m.organization_id AND n.account_id <> m.account_id
                    AND n.status = '${MEMBERSHIP_STATUS.ACTIVE}') AS has_other_members,
         EXISTS (SELECT 1 FROM identity.membership n
                  WHERE n.organization_id = m.organization_id AND n.account_id <> m.account_id
                    AND n.status = '${MEMBERSHIP_STATUS.ACTIVE}'
                    AND n.role = '${MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR}') AS has_other_administrators
    FROM identity.membership m
    JOIN core.organization o ON o.id = m.organization_id
   WHERE m.account_id = $1 AND m.status = '${MEMBERSHIP_STATUS.ACTIVE}'
   ORDER BY ${collated('o.name')}, o.id`;

/**
 * Where each category an erasure leaves names the person, as one `EXISTS` a store (§12.5.7's categories; row (4)). `$1`
 * is the account or null, `$2` the address, `$3` its digest in the platform's audit log. **A null account matches
 * nothing**, so a visitor is judged by the address alone.
 *
 * **The changes a person made are found by their membership first**: every one ever held, and every invitation, was
 * itself a recorded change that names them. **A report's text is not searched**: what people typed into an answer is the
 * organization's, and the reply says so (row (4)). No `billing` table exists yet; the one that first holds a fiscal
 * document adds its arm here, with `FISCAL_RECORDS`.
 */
const KEPT = {
  [PERSONAL_DATA_CATEGORY.REPORT_CONTENT]: `
    EXISTS (SELECT 1 FROM core.report WHERE filed_by = $1)
    OR EXISTS (SELECT 1 FROM core.report_disclosure_value WHERE overridden_by = $1)
    OR EXISTS (SELECT 1 FROM core.reporting_period WHERE locked_by = $1)
    OR EXISTS (SELECT 1 FROM core.period_reopening WHERE reopened_by = $1)
    OR EXISTS (SELECT 1 FROM core.validation_run WHERE evaluated_by = $1)
    OR EXISTS (SELECT 1 FROM core.report_migration WHERE decided_by = $1)
    OR EXISTS (SELECT 1 FROM core.organization WHERE lower(contact_email) = $2)
    OR EXISTS (SELECT 1 FROM core.reporting_entity WHERE lower(report_contact_email) = $2)
    OR EXISTS (SELECT 1 FROM core.entity_snapshot WHERE lower(payload ->> 'report_contact_email') = $2)`,
  [PERSONAL_DATA_CATEGORY.CALCULATOR_INPUTS]: `
    EXISTS (SELECT 1 FROM core.calc_source WHERE override_by = $1)
    OR EXISTS (SELECT 1 FROM core.calc_input WHERE override_by = $1)
    OR EXISTS (SELECT 1 FROM core.calc_run WHERE recorded_by = $1)`,
  [PERSONAL_DATA_CATEGORY.EXPORTS]: `EXISTS (SELECT 1 FROM core.export_artifact WHERE requested_by = $1)`,
  [PERSONAL_DATA_CATEGORY.CHANGE_HISTORY]: `
    EXISTS (SELECT 1 FROM identity.membership WHERE account_id = $1)
    OR EXISTS (SELECT 1 FROM identity.invitation WHERE lower(invited_email) = $2)
    OR EXISTS (SELECT 1 FROM core.field_change WHERE actor_id = $1)
    OR EXISTS (SELECT 1 FROM core.field_change
                WHERE field_name = 'invited_email' AND $2 IN (lower(old_value), lower(new_value)))`,
  [PERSONAL_DATA_CATEGORY.ACCESS_RECORDS]: `
    EXISTS (SELECT 1 FROM audit.support_access_log WHERE actor_id = $1 OR requester_id = $1)
    OR EXISTS (SELECT 1 FROM audit.monitor_report_opening WHERE officer_account_id = $1)`,
  [PERSONAL_DATA_CATEGORY.SYSTEM_AUDIT]: `
    EXISTS (SELECT 1 FROM audit.system_audit_log WHERE actor_id = $1 OR target_id = $1 OR subject = $3)`,
} as const satisfies Partial<Record<PersonalDataCategory, string>>;

type KeptCategory = keyof typeof KEPT;

const KEPT_CATEGORIES = Object.keys(KEPT) as KeptCategory[];

type TraceRow = Record<KeptCategory | 'invited' | 'notified', boolean>;

const TRACES = `
  SELECT ${KEPT_CATEGORIES.map((category) => `(${KEPT[category]}) AS ${category}`).join(',\n         ')},
         (EXISTS (SELECT 1 FROM identity.invitation WHERE lower(invited_email) = $2)
          OR EXISTS (SELECT 1 FROM core.org_relationship WHERE lower(invited_email) = $2)) AS invited,
         (EXISTS (SELECT 1 FROM notification.delivery WHERE lower(recipient_address) = $2)
          OR EXISTS (SELECT 1 FROM notification.suppressed_address WHERE address_key = $2)
          OR EXISTS (SELECT 1 FROM audit.outbox_event
                      WHERE lower(payload ->> 'email') = $2 AND event_type <> '${ADMIN_INVITATION_ISSUED}')) AS notified`;

/**
 * `REQUESTER_HOLDINGS` (task 197; `architecture.md` §12.5.6's task-197 row (4)), **through `esg_admin_ro`**: a person's
 * traces are in every organization they ever belonged to, which no request's tenant binding reaches. One acquisition,
 * logged before it reads under a purpose of its own, and nothing but facts comes back — the person's data is neither
 * shown nor selected, their organizations' names aside.
 */
@Injectable()
export class RequesterHoldingsRepository implements RequesterHoldingsReader {
  constructor(private readonly adminReadOnly: AdminReadOnly) {}

  read({ reference, operatorId }: RequesterHoldingsRead): Promise<RequesterHoldings | null> {
    return this.adminReadOnly.acquire(
      { requesterId: operatorId, purpose: ACQUISITION_PURPOSE.REQUESTER_ERASURE, organizationId: null },
      (runner) => this.held(runner, reference),
    );
  }

  private async held(runner: QueryRunner, reference: string): Promise<RequesterHoldings | null> {
    const [subject] = (await runner.query(SUBJECT, [reference])) as (SubjectRow | undefined)[];
    if (subject === undefined) return null;

    const organizations = (await runner.query(ORGANIZATIONS, [subject.account_id])) as OrganizationRow[];
    const [traces] = (await runner.query(TRACES, [
      subject.account_id,
      subject.address,
      auditSubject(subject.address),
    ])) as TraceRow[];

    return {
      sentSignedIn: subject.sent_signed_in,
      hasAccount: subject.account_id !== null,
      organizations: organizations.map((row) => ({
        name: row.name,
        administered: row.administered,
        hasOtherMembers: row.has_other_members,
        hasOtherAdministrators: row.has_other_administrators,
      })),
      invited: traces.invited,
      notified: traces.notified,
      kept: KEPT_CATEGORIES.filter((category) => traces[category]),
    };
  }
}
