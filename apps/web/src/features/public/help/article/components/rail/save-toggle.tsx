import { BUTTON_VARIANT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { OneButtonForm } from '@/shared/one-button-form';
import pageStyles from '../../../shared/help-page.module.css';
import { saveArticleAction, unsaveArticleAction } from '../../actions/actions';
import { HELP_ARTICLE_MESSAGES } from '../shared/help-article-messages';
import styles from './rail.module.css';

/**
 * S-33's *Save this article for later* and its reverse (task 235; artboard 03; `architecture.md` §12.5.6's task-235 row
 * (5)) — **a form posting to a Server Action**, bound to the article, so it saves before the page has hydrated; the page
 * is drawn again from what the api then holds. Saved, it says so and offers to take it away.
 */
export async function SaveToggle({ articleKey, saved }: { readonly articleKey: string; readonly saved: boolean }) {
  const t = await getTranslations(HELP_ARTICLE_MESSAGES);

  if (saved) {
    return (
      <div className={styles.saved}>
        <p className={`t-caption ${pageStyles.muted}`}>{t('save.done')}</p>
        <OneButtonForm action={unsaveArticleAction.bind(null, { articleKey })} variant={BUTTON_VARIANT.SECONDARY}>
          {t('save.remove')}
        </OneButtonForm>
      </div>
    );
  }
  return (
    <OneButtonForm action={saveArticleAction.bind(null, { articleKey })} variant={BUTTON_VARIANT.SECONDARY}>
      {t('save.action')}
    </OneButtonForm>
  );
}
