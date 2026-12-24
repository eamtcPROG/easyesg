import { getTranslations } from 'next-intl/server';
import { Mascot, MASCOT_POSE } from './mascot';
import { ProbedReturnLink } from './probed-return-link';
import styles from './address-not-found.module.css';

/**
 * `error — not found` — the address resolves to nothing (`design_spec.md` §4.5, as amended by task 287): the leaf with
 * its magnifying glass beside the message, the way on as a button, and both centred on a page of their own.
 *
 * **It no longer shares `AddressNotice`'s anatomy.** That one stands inside chrome a reader already has; this is a page
 * with nothing else on it, so it is drawn as one — which is also why its title is the larger step.
 *
 * **Its way back is decided in the browser** (task 74.4): this renders inside `[locale]/not-found.tsx`, which every page
 * beneath it renders eagerly, so it may read nothing per request — `address-notice.tsx` says why.
 *
 * **In `shared/` because no feature owns it**: `[locale]/not-found.tsx` draws it for an address that is nobody's.
 */
export async function AddressNotFound() {
  const t = await getTranslations('chrome.notFound');

  return (
    <div className={styles.page}>
      <Mascot pose={MASCOT_POSE.SEARCHING} className={styles.figure} />
      <div className={styles.words}>
        <div className={styles.message}>
          <h1 className={`t-display ${styles.title}`}>{t('title')}</h1>
          <p className={styles.body}>{t('body')}</p>
          <p className={styles.next}>{t('next')}</p>
        </div>
        <ProbedReturnLink actionHome={t('actionHome')} actionSignIn={t('actionSignIn')} className={styles.action} />
      </div>
    </div>
  );
}
