import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { StandInScreen } from '@/shared/stand-in-screen';
import { PREVIEW_MESSAGES } from '../shared/preview-messages';

/**
 * S-10 for a report of another organization, or with none bound (§8.1's *error — permission*), in place of the whole
 * screen, so `StandInScreen` brings its heading and its `<main>` (UX-99). A view-only member of this one is
 * `PreviewRefused`, beside the report's bar.
 */
export async function PreviewNotPermitted() {
  const t = await getTranslations(PREVIEW_MESSAGES);
  return (
    <StandInScreen title={t('title')}>
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('forbidden.title')} action={null}>
        {t('forbidden.body')}
      </Callout>
    </StandInScreen>
  );
}
