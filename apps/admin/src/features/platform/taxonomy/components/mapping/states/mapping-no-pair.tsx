import { useTranslations } from 'use-intl';
import { MAPPING_MESSAGES } from '../shared/mapping-messages';

/** The mapping region's arm before there is a pair: fewer than two versions are registered. */
export function MappingNoPair() {
  const t = useTranslations(MAPPING_MESSAGES);
  return <p className="t-body text-[var(--text-muted)]">{t('noPair')}</p>;
}
