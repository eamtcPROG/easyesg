import type { PersonalDataCategory } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';

/**
 * One side of an erasure's plan, what goes or what stays, a line per category — and *nothing* in words where a side is
 * empty, since a heading over no list reads as one that failed to load.
 */
export function ErasureCategories({ categories }: { readonly categories: readonly PersonalDataCategory[] }) {
  const t = useTranslations(DATA_REQUESTS_MESSAGES);
  if (categories.length === 0) return <p>{t('nothing')}</p>;
  return (
    <ul className="list-disc ps-[var(--space-5)]">
      {categories.map((category) => (
        <li key={category}>{t(`categories.${category}`)}</li>
      ))}
    </ul>
  );
}
