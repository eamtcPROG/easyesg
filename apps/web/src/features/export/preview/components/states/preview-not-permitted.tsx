import { Callout, CALLOUT_INTENT, FocusColumn } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { PREVIEW_MESSAGES } from '../shared/preview-messages';

/**
 * S-10 for a report of another organization, or with none bound (§8.1's *error — permission*), in place of the whole
 * screen, so `FocusColumn` brings the page's `<main>` (UX-99). A view-only member of this one is `PreviewRefused`,
 * beside the report's bar.
 */
export async function PreviewNotPermitted() {
  const t = await getTranslations(`${PREVIEW_MESSAGES}.forbidden`);
  return (
    <FocusColumn>
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
        {t('body')}
      </Callout>
    </FocusColumn>
  );
}
