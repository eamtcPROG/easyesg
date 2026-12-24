import { useFormatter, useTranslations } from 'use-intl';
import { instantOfLegalDay } from '~/i18n/legal-day';
import { FACTOR_MESSAGES } from '../shared/factor-messages';

/** Which reporting periods a revision applies to, by the day they start: every bound it states, and neither where it states none. */
export function RevisionPeriods({ from, to }: { readonly from: string; readonly to: string }) {
  const t = useTranslations(`${FACTOR_MESSAGES}.periods`);
  const format = useFormatter();
  const day = (date: string) => format.dateTime(instantOfLegalDay({ date }), 'long');
  if (from === '') return to === '' ? t('all') : t('until', { to: day(to) });
  return to === '' ? t('since', { from: day(from) }) : t('between', { from: day(from), to: day(to) });
}
