'use client';

import { EmptyState } from '@easyesg/ui';
import { Files } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { EXPORTS_MESSAGES } from '../shared/exports-messages';

/**
 * S-11's history before the report's first export (§8.1's *empty — first use*). The dialogue above is the way on, so this
 * one teaches and points nowhere else.
 */
export function ExportsFirstUse() {
  const t = useTranslations(`${EXPORTS_MESSAGES}.history.empty.firstUse`);
  return (
    <EmptyState icon={<Files />} title={t('title')} action={null}>
      {t('body')}
    </EmptyState>
  );
}
