import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { StandInScreen } from '@/shared/stand-in-screen';
import { PREVIEW_MESSAGES } from '../shared/preview-messages';

/**
 * S-10 while its read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. In place
 * of the whole screen, so `StandInScreen` brings its heading and its `<main>` (UX-99).
 */
export async function PreviewUnreachable() {
  const t = await getTranslations(PREVIEW_MESSAGES);
  return (
    <StandInScreen title={t('title')}>
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('unreachable.title')} action={null}>
        {t('unreachable.body')}
      </Callout>
    </StandInScreen>
  );
}
