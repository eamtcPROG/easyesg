import type { SupportChannel } from '@easyesg/contracts';
import { TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import pageStyles from '../../../shared/help-page.module.css';
import { supportWordsOf } from '../../../shared/support-words';
import { HELP_CENTRE_MESSAGES } from '../shared/help-centre-messages';
import styles from './rail.module.css';

/**
 * *Ask us directly* (tasks 227, 228; artboard 02) — a visitor's way to a person without an account: support's mailbox
 * and its office hours, read from the support channel with no session (`architecture.md` §12.5.6's task-227 row (4),
 * (5)), and the languages a person answers in. Where the channel cannot be read the address and the hours are left out,
 * never guessed; S-34's form still reaches support.
 */
export async function AskDirectly({ channel }: { readonly channel: SupportChannel | null }) {
  const [t, words] = await Promise.all([
    getTranslations(HELP_CENTRE_MESSAGES),
    channel === null ? null : supportWordsOf(channel),
  ]);

  return (
    <section aria-labelledby="help-direct" className={pageStyles.card}>
      <div className={pageStyles.cardOnly}>
        <h2 id="help-direct" className={pageStyles.eyebrow}>
          {t('direct.eyebrow')}
        </h2>
        <p className={`t-caption ${pageStyles.body}`}>{t('direct.body')}</p>
        {channel === null ? null : (
          <p className={styles.address}>
            <TextLink href={`mailto:${channel.address}`}>{channel.address}</TextLink>
          </p>
        )}
        {words === null ? null : <p className={`t-caption ${pageStyles.muted}`}>{words.hoursInZone}</p>}
        <p className={`t-caption ${pageStyles.muted}`}>{t('direct.languages')}</p>
      </div>
    </section>
  );
}
