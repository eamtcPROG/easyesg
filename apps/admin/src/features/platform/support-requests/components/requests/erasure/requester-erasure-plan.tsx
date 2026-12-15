import type { PersonalDataCategory, RequesterErasurePreview } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'use-intl';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';

/**
 * What an erasure takes and what it leaves, a line per category (task 197) — in the words the record will use, since the
 * record is written from the same two lists. Beneath them, what an operator would not guess from a list: that the
 * address has no account, and which organizations are left with nobody.
 */
export function RequesterErasurePlan({ preview }: { readonly preview: RequesterErasurePreview }) {
  const t = useTranslations(`${DATA_REQUESTS_MESSAGES}.erasure`);
  const format = useFormatter();
  return (
    <>
      <dl className="flex flex-col gap-[var(--space-4)]">
        <div className="flex flex-col gap-[var(--space-1)]">
          <dt className="t-label">{t('erases')}</dt>
          <dd className="t-body">
            <Categories categories={preview.erases} />
          </dd>
        </div>
        <div className="flex flex-col gap-[var(--space-1)]">
          <dt className="t-label">{t('keeps')}</dt>
          <dd className="t-body flex flex-col gap-[var(--space-1)]">
            <Categories categories={preview.keeps} />
            <p className="t-caption text-[var(--text-muted)]">{t('keepsHelp')}</p>
          </dd>
        </div>
      </dl>
      {preview.hasAccount ? null : <p className="t-body">{t('addressOnly')}</p>}
      {preview.leavesEmpty.length === 0 ? null : (
        <p className="t-body">{t('leavesEmpty', { organizations: format.list(preview.leavesEmpty, 'enumeration') })}</p>
      )}
    </>
  );
}

function Categories({ categories }: { readonly categories: readonly PersonalDataCategory[] }) {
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
