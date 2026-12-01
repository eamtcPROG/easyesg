import { CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { HELP_SEARCHES_MESSAGES } from '../shared/help-searches-messages';

/** A-23's *error — permission* (task 232): the operator's roles hold no content permission, so the api refused the read. */
export function HelpSearchesForbidden() {
  const t = useTranslations(`${HELP_SEARCHES_MESSAGES}.forbidden`);
  return (
    <Callout intent={CALLOUT_INTENT.ATTENTION} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
