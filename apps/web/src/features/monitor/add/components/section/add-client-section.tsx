import { isMonitor, mayAdminister } from '@/lib/membership';
import { ASK_AGAIN_PARAM } from '@/lib/routes';
import { readActiveMembership } from '@/server/data/memberships';
import { readMonitorRoster } from '@/server/data/monitor';
import { TENANT_READ } from '@/server/data/tenant-read';
import { AddClientForm } from '../form/add-client-form';
import { AddClientFrame } from '../frame/add-client-frame';
import { AddClientNotMonitor } from '../states/add-client-not-monitor';
import { AddClientNotPermitted } from '../states/add-client-not-permitted';

/**
 * S-45's section (task 245.3; UC-218; `design_spec.md` S-45): the frame, and in it the form — or the state that replaces
 * it.
 *
 * **The arm is read from the membership the global tier already read** (`cache()`d, so no request of its own), and is
 * presentation only: `POST /monitor/clients` refuses anyone but a monitor's Administrator, 403, whatever this draws.
 * **Not a monitor is asked first**, so a company's administrator learns whose screen this is rather than that a role is
 * missing.
 *
 * **S-44's *ask again* names its entry in the address** (task 293), and the company's name is read from the reader's own
 * roster — so the address carries no company, and an id the roster does not hold, or a roster that cannot be read, fills
 * nothing in. Read only when it was asked for.
 */
export async function AddClientSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, membership] = await Promise.all([searchParams, readActiveMembership()]);

  if (!isMonitor(membership)) {
    return (
      <AddClientFrame>
        <AddClientNotMonitor />
      </AddClientFrame>
    );
  }
  if (!mayAdminister(membership)) {
    return (
      <AddClientFrame>
        <AddClientNotPermitted />
      </AddClientFrame>
    );
  }
  return (
    <AddClientFrame>
      <AddClientForm name={await askedAgain(query[ASK_AGAIN_PARAM])} />
    </AddClientFrame>
  );
}

/** The name of the company the address asks again, or none. */
async function askedAgain(entry: string | string[] | undefined): Promise<string> {
  if (typeof entry !== 'string') return '';
  const roster = await readMonitorRoster();
  if (roster.status !== TENANT_READ.READY) return '';
  return roster.clients.find((client) => client.id === entry)?.clientName ?? '';
}
