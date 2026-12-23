import { getTranslations } from 'next-intl/server';
import { AddressNotice } from './address-notice';
import { ReturnLink } from './return-link';

/**
 * `error — not yet available` — a real route whose screen has not shipped. In `shared/` because no feature owns it: a
 * route waiting for its screen draws it, and so does a legal document waiting for its controller.
 */
export async function NotYetAvailable() {
  const t = await getTranslations('chrome.notYetAvailable');
  return (
    <AddressNotice
      title={t('title')}
      body={t('body')}
      action={<ReturnLink actionHome={t('actionHome')} actionSignIn={t('actionSignIn')} />}
    />
  );
}
