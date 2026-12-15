import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { StandInScreen } from '@/shared/stand-in-screen';
import { EXPORTS_MESSAGES } from '../shared/exports-messages';

/**
 * S-11 for a report of another organization, or with none bound (§8.1's *error — permission*), in place of the whole
 * screen, so `StandInScreen` brings its heading and its `<main>` (UX-99). A view-only member of this one is
 * `ExportsRefused`, beside the report's bar.
 */
export async function ExportsNotPermitted() {
  const t = await getTranslations(EXPORTS_MESSAGES);
  return (
    <StandInScreen title={t('title')}>
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('forbidden.title')} action={null}>
        {t('forbidden.body')}
      </Callout>
    </StandInScreen>
  );
}
