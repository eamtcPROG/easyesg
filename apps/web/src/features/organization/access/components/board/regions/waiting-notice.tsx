import { Bell, ChevronRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { WaitingRequest } from '../../../tools/waiting-requests';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import styles from '../../styles/access.module.css';

/** The heading's id, which names the notice's region. */
const HEADING_ID = 'waiting-requests';

/**
 * The requests that wait for this organization's answer, said over the view a reader lands on (task 289; `design_spec.md`
 * S-16): how many, and each by name, its link opening that request's dialogue over its own tab. The tabs carry the
 * number too; what the number is of is here.
 *
 * **Not a Callout**: nothing went wrong and nothing just happened, so it has no intent to take and announces nothing. It
 * takes the waiting status's colours, the chip's on the rows it leads to. Nothing waiting, nothing drawn.
 */
export async function WaitingNotice({ requests }: { readonly requests: readonly WaitingRequest[] }) {
  if (requests.length === 0) return null;
  const t = await getTranslations(`${ACCESS_MESSAGES}.waiting`);

  return (
    <section aria-labelledby={HEADING_ID} className={styles.waiting}>
      <Bell aria-hidden="true" className={styles.waitingIcon} />
      <div className={styles.waitingBody}>
        <h2 id={HEADING_ID} className={styles.waitingHeading}>
          {t('heading', { count: requests.length })}
        </h2>
        <ul className={styles.waitingList}>
          {requests.map((request) => (
            <li key={request.id}>
              <Link href={request.href} className={styles.waitingLink}>
                {t(request.requester, { name: request.name })}
                <ChevronRight aria-hidden="true" className={styles.waitingChevron} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
