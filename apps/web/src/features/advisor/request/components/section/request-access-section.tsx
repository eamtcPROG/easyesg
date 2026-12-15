import type { ReactNode } from 'react';
import { isFirm, mayAdminister } from '@/lib/membership';
import { readRoster } from '@/server/data/advisor-workspace';
import { readActiveMembership } from '@/server/data/memberships';
import { TENANT_READ } from '@/server/data/tenant-read';
import { ClientCounter } from '../../../shared/client-counter';
import { RequestAccessForm } from '../form/request-access-form';
import { RequestAccessHeading } from '../heading/request-access-heading';
import styles from '../shared/request-access.module.css';
import { RequestAccessNotFirm } from '../states/request-access-not-firm';
import { RequestAccessNotPermitted } from '../states/request-access-not-permitted';

/**
 * S-41's section (task 116.7; `design_spec.md` S-41): the heading, then the form — or the state that replaces it.
 *
 * **The arm is read from the membership the global tier already read** (`readActiveMembership` is `cache()`d, so no
 * request of its own), and like every such mark it is presentation only: `POST /advisor/clients` refuses anyone but the
 * firm's Administrator with 403 `insufficient-role`, whatever this draws. **Not a firm is asked first**, so a company's
 * administrator learns whose screen this is rather than that a role is missing.
 *
 * **The client counter stands above the form** (task 118.1) so the quota is seen before it is met — read from
 * `GET /advisor/roster` in the form's arm alone, the roster being the Administrator's, and left out where that read
 * fails, the form being usable without it.
 */
export async function RequestAccessSection() {
  const membership = await readActiveMembership();

  let body: ReactNode;
  if (!isFirm(membership)) {
    body = <RequestAccessNotFirm />;
  } else if (!mayAdminister(membership)) {
    body = <RequestAccessNotPermitted />;
  } else {
    const roster = await readRoster();
    body = (
      <>
        {roster.status === TENANT_READ.READY ? <ClientCounter quota={roster.roster.quota} /> : null}
        <RequestAccessForm />
      </>
    );
  }

  return (
    <div className={styles.column}>
      <RequestAccessHeading />
      {body}
    </div>
  );
}
