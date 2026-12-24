import type { ClientQuota } from '@easyesg/contracts';
import { USAGE_STANDING, UsageCounter } from '@easyesg/ui';
import { Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { usageRegion } from '@/lib/usage-region';
import styles from './client-counter.module.css';
import { ROSTER_MESSAGES } from './roster-messages';

/**
 * The client counter (task 118.1; `design_spec.md` S-40, S-41; UX-52): the clients on the roster against the plan's
 * client quota, *pending and active entries both counting* (182/149) — the api's count, `GET /advisor/roster`'s `quota`.
 * S-40 draws it beside *request access*, and S-41 beside *send request*, so the quota is seen before it is met.
 *
 * **In `advisor/shared/` because both screens read it**, and nothing else is admitted here: a file joins this folder
 * only when the roster and the request form both draw it (`shared-admission-test`).
 *
 * **The words carry the standing** (UX-102), `SeatCounter`'s rule: *one place left*, *none left*. With no ceiling — no
 * plan can set one before the billing context (task 54.2's null implementation) — the count alone.
 */
export async function ClientCounter({ quota }: { readonly quota: ClientQuota }) {
  const t = await getTranslations(`${ROSTER_MESSAGES}.counter`);
  const region = usageRegion(quota);
  const used = (figure: ReactNode) => <span className={styles.used}>{figure}</span>;

  let text: ReactNode;
  if (!region.bounded) {
    text = t.rich('unbounded', { used: region.used, b: used });
  } else {
    const words = { used: region.used, limit: region.limit, b: used };
    switch (region.standing) {
      case USAGE_STANDING.REACHED:
        text = t.rich('reached', words);
        break;
      case USAGE_STANDING.APPROACHING:
        text = t.rich('approaching', words);
        break;
      case USAGE_STANDING.WITHIN:
        text = t.rich('within', words);
        break;
      default: {
        const unhandled: never = region;
        throw new Error(`Unhandled client standing: ${JSON.stringify(unhandled)}`);
      }
    }
  }

  return (
    <UsageCounter standing={region.standing}>
      <span className={styles.counter}>
        <Users className={styles.icon} aria-hidden="true" />
        <span>{text}</span>
      </span>
    </UsageCounter>
  );
}
