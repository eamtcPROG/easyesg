import type { ReactNode } from 'react';
import { isFirm } from '@/lib/membership';
import { applyRosterView, readRosterView } from '@/lib/relationship-roster';
import { readRoster } from '@/server/data/advisor-workspace';
import { readActiveMembership } from '@/server/data/memberships';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { ClientCounter } from '../../../shared/client-counter';
import { rosterRows } from '../../tools/roster';
import { RosterHeading } from '../heading/roster-heading';
import { RosterList } from '../list/roster-list';
import styles from '../shared/roster.module.css';
import { RosterNotFirm } from '../states/roster-not-firm';
import { RosterNotPermitted } from '../states/roster-not-permitted';
import { RosterUnreachable } from '../states/roster-unreachable';

/**
 * S-40's one region (task 118.1; UC-199, UC-200, UC-205; `design_spec.md` S-40): the reads, and which of §8.1's arms
 * applies. **The roster is the firm Administrator's alone** (182/144): the api refuses a staff member and an
 * organization that is no firm alike, 403, and the membership — React-`cache()`d, read by the global tier already —
 * tells the two apart.
 *
 * **The reads run together** (`async-parallel`): the query string, the roster and the membership.
 */
export async function RosterSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, membership] = await Promise.all([searchParams, readRoster(), readActiveMembership()]);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    body = isFirm(membership) ? <RosterNotPermitted /> : <RosterNotFirm />;
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = <RosterUnreachable />;
  } else {
    const view = readRosterView(query);
    body = (
      <RosterList
        page={applyRosterView({ entries: rosterRows(read.roster.entries), view })}
        view={view}
        counter={<ClientCounter quota={read.roster.quota} />}
      />
    );
  }

  return (
    <div className={styles.screen}>
      <RosterHeading />
      {body}
    </div>
  );
}
