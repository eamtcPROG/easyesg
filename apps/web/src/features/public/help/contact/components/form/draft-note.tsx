'use client';

import { CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { DRAFT_STANDING, type DraftStanding } from '@/client/support-draft/support-draft-store';
import { CONTACT_MESSAGES } from '../shared/contact-messages';
import styles from '../shared/contact.module.css';

/**
 * What S-34 says about its draft (task 236; `architecture.md` §12.5.6's task-236 row (4)) — that an unsent request was
 * restored, that *Save as draft* kept it, or that the browser would not, which a reader must know before leaving. Nothing
 * while the draft is simply being kept: the question's own help says it is.
 */
export function DraftNote({ standing }: { readonly standing: DraftStanding }) {
  const t = useTranslations(CONTACT_MESSAGES);

  if (standing === DRAFT_STANDING.REFUSED) {
    return (
      <Callout intent={CALLOUT_INTENT.WARNING} title={t('draft.refused.title')} action={null}>
        {t('draft.refused.body')}
      </Callout>
    );
  }
  const said =
    standing === DRAFT_STANDING.RESTORED ? t('draft.restored') : standing === DRAFT_STANDING.SAVED ? t('draft.saved') : null;
  return (
    <p role="status" className={styles.hint}>
      {said}
    </p>
  );
}
