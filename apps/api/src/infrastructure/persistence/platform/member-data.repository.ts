import { Injectable } from '@nestjs/common';
import { toLocale } from '@easyesg/i18n';
import type { QueryRunner } from 'typeorm';
import type { Appearance } from '@api/modules/identity/account/models/account.model';
import type { MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import { ACQUISITION_PURPOSE } from '@api/modules/platform/support-access/models/support-access-log.model';
import { changeActionOf, changedRecordOf } from '@api/modules/platform/support/domain/changed-record';
import type { MemberDataRead, MemberDataReader } from '@api/modules/platform/support/interfaces/member-data.interface';
import type { MemberData } from '@api/modules/platform/support/models/member-export.model';
import { AdminReadOnly } from '../admin-readonly';
import { requesterSubject } from './requester-subject';

interface ProfileRow {
  readonly email: string;
  readonly given_name: string | null;
  readonly family_name: string | null;
  readonly job_title: string | null;
  readonly phone: string | null;
  readonly locale: string;
  readonly email_locale: string;
  readonly export_locale: string;
  readonly appearance: string;
  readonly created_at: Date;
  readonly verified_at: Date | null;
}

interface MembershipRow {
  readonly organization_name: string;
  readonly role: MembershipRole;
  readonly created_at: Date;
  readonly removed_at: Date | null;
}

interface ChangeRow {
  readonly occurred_at: Date;
  readonly organization_name: string | null;
  readonly table_name: string;
  readonly operation: string;
}

const PROFILE = `
  SELECT email, given_name, family_name, job_title, phone, locale, email_locale, export_locale, appearance,
         created_at, verified_at
    FROM identity.account WHERE id = $1`;

/** Every membership ever held: one that ended stays on its row, removed. */
const MEMBERSHIPS = `
  SELECT o.name AS organization_name, m.role, m.created_at, m.removed_at
    FROM identity.membership m
    JOIN core.organization o ON o.id = m.organization_id
   WHERE m.account_id = $1
   ORDER BY m.created_at, m.id`;

/**
 * What the person did, one row per record per transaction: the trail holds a row per column, and which columns is not
 * said. **No value, field or record is selected** (row (1)) — the record's id only tells one from another while grouping.
 *
 * **It reads the whole trail**: every index on it leads with an organization, and a person's changes are in organizations
 * their memberships need not name — a firm's clients, and any since deleted. A handful of requests a year do not earn an
 * index every captured change would pay for.
 */
const CHANGES = `
  SELECT fc.occurred_at, o.name AS organization_name, fc.table_name, fc.operation
    FROM (SELECT occurred_at, organization_id, table_name, record_id, operation, min(id::text) AS first_id
            FROM core.field_change
           WHERE actor_id = $1
           GROUP BY occurred_at, organization_id, table_name, record_id, operation) fc
    LEFT JOIN core.organization o ON o.id = fc.organization_id
   ORDER BY fc.occurred_at, fc.first_id`;

/**
 * `MEMBER_DATA` (task 198; `architecture.md` §12.5.6's task-198 row), **through `esg_admin_ro`**: a person's memberships and
 * changes are in every organization they ever worked in, which no request's tenant binding reaches. One acquisition,
 * logged before it reads under a purpose of its own.
 */
@Injectable()
export class MemberDataRepository implements MemberDataReader {
  constructor(private readonly adminReadOnly: AdminReadOnly) {}

  read({ reference, operatorId }: MemberDataRead): Promise<{ readonly member: MemberData | null } | null> {
    return this.adminReadOnly.acquire(
      { requesterId: operatorId, purpose: ACQUISITION_PURPOSE.MEMBER_EXPORT, organizationId: null },
      async (runner) => {
        const subject = await requesterSubject(runner, reference);
        if (subject === null) return null;
        return { member: subject.accountId === null ? null : await memberOf(runner, subject.accountId) };
      },
    );
  }
}

const memberOf = async (runner: QueryRunner, accountId: string): Promise<MemberData> => {
  const [profile] = (await runner.query(PROFILE, [accountId])) as ProfileRow[];
  const memberships = (await runner.query(MEMBERSHIPS, [accountId])) as MembershipRow[];
  const changes = (await runner.query(CHANGES, [accountId])) as ChangeRow[];
  return {
    profile: {
      email: profile.email,
      givenName: profile.given_name,
      familyName: profile.family_name,
      jobTitle: profile.job_title,
      phone: profile.phone,
      locale: toLocale(profile.locale),
      emailLocale: toLocale(profile.email_locale),
      exportLocale: toLocale(profile.export_locale),
      // `account_appearance_known` makes it safe, as `account-row.ts` says.
      appearance: profile.appearance as Appearance,
      registeredAt: profile.created_at,
      emailConfirmedAt: profile.verified_at,
    },
    memberships: memberships.map((row) => ({
      organizationName: row.organization_name,
      role: row.role,
      from: row.created_at,
      until: row.removed_at,
    })),
    changes: changes.map((row) => ({
      at: row.occurred_at,
      organizationName: row.organization_name,
      record: changedRecordOf(row.table_name),
      action: changeActionOf(row.operation),
    })),
  };
};
