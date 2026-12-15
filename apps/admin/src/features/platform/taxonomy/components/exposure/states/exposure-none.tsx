import type { TaxonomyExposure } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { EXPOSURE_MESSAGES } from '../shared/exposure-messages';

/** The exposure region's empty arm (task 67.6): no report is pinned to a version older than the newest. */
export function ExposureNone({ exposure }: { readonly exposure: TaxonomyExposure }) {
  const t = useTranslations(EXPOSURE_MESSAGES);
  return <p className="t-body text-[var(--text-muted)]">{t('none', { newest: exposure.newest ?? '' })}</p>;
}
