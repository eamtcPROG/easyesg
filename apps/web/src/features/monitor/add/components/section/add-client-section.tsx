import { isMonitor, mayAdminister } from '@/lib/membership';
import { readActiveMembership } from '@/server/data/memberships';
import { AddClientForm } from '../form/add-client-form';
import { AddClientHeading } from '../heading/add-client-heading';
import styles from '../shared/add-client.module.css';
import { AddClientNotMonitor } from '../states/add-client-not-monitor';
import { AddClientNotPermitted } from '../states/add-client-not-permitted';

/**
 * S-45's section (task 245.3; UC-218; `design_spec.md` S-45): the heading, then the form — or the state that replaces it.
 *
 * **The arm is read from the membership the global tier already read** (`cache()`d, so no request of its own), and is
 * presentation only: `POST /monitor/clients` refuses anyone but a monitor's Administrator, 403, whatever this draws.
 * **Not a monitor is asked first**, so a company's administrator learns whose screen this is rather than that a role is
 * missing.
 */
export async function AddClientSection() {
  const membership = await readActiveMembership();

  return (
    <div className={styles.column}>
      <AddClientHeading />
      {!isMonitor(membership) ? (
        <AddClientNotMonitor />
      ) : !mayAdminister(membership) ? (
        <AddClientNotPermitted />
      ) : (
        <AddClientForm />
      )}
    </div>
  );
}
