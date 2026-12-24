import { getTranslations } from 'next-intl/server';
import { RecordCard, Spinner } from '@easyesg/ui';
import { ENTITIES_MESSAGES, ENTITY_RECORD_MESSAGES } from '@/features/entities/components/shared/entity-messages';
import styles from '@/features/entities/components/styles/entities.module.css';
import { ROUTES } from '@/lib/routes';
import { PageBackBar } from '@/shared/page-back-bar';

/**
 * S-13's record, in its create mode — its **loading — initial** (§8.1, UX-90; task 137), on S-16's precedent: the whole body waits
 * on the section's read, so a route-level boundary is the one there is. It stands where the entities index's loading
 * state used to, which drew the list's heading over a record. **No `activateRequestLocale` here** — Next passes
 * `loading.tsx` no props, so messages resolve through `requestLocale` alone, correct only while `[locale]` declares
 * `force-dynamic`.
 */
export default async function NewEntityLoading() {
  const [t, tEntities] = await Promise.all([
    getTranslations(ENTITY_RECORD_MESSAGES),
    getTranslations(ENTITIES_MESSAGES),
  ]);

  return (
    <div className={styles.screen} data-sunken-ground>
      <RecordCard
        bar={
          <PageBackBar
            back={{ href: ROUTES.ENTITIES, label: t('back') }}
            trail={[{ href: ROUTES.ENTITIES, label: tEntities('title') }]}
            current={t('createTitle')}
          />
        }
        title={t('createTitle')}
      >
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </RecordCard>
    </div>
  );
}
