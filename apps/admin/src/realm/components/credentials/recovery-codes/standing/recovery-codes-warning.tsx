import { CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'use-intl';
import { RECOVERY_CODES_STANDING, type CodesStanding } from '../../../../tools/recovery-codes-standing';

/**
 * What the recovery-code card warns of at rest (tasks 151, 294): no set ever issued — the screen's *empty, first use*,
 * since only this card mints one — or every code of the last one spent.
 *
 * **`action={null}`**: each ends by saying to issue a set, which the card's one act above does. A second copy of it in the
 * warning would ask the reader which to trust.
 */
export function RecoveryCodesWarning({
  standing,
}: {
  readonly standing: Exclude<CodesStanding, { readonly kind: typeof RECOVERY_CODES_STANDING.REMAINING }>;
}) {
  const t = useTranslations('realm.credentials.recoveryCodes');
  const format = useFormatter();

  return standing.kind === RECOVERY_CODES_STANDING.NONE_ISSUED ? (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('noneTitle')} action={null}>
      {t('none')}
    </Callout>
  ) : (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('exhaustedTitle')} action={null}>
      {t('exhaustedBody', { issuedAt: format.dateTime(standing.issuedAt, 'short') })}
    </Callout>
  );
}
