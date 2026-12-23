'use client';

import { useTranslations } from 'next-intl';
import { use } from 'react';
import type { ContactReport } from '../../tools/contact-reports';
import { CONTACT_MESSAGES } from '../shared/contact-messages';
import { KnownFact } from './known-fact';

/**
 * The factor set the report's figures use, once it is read — nothing where none could be. **Apart from the other facts
 * because it waits** (task 275.2): the boundary around it holds back this one line and not the list.
 */
export function FactorSetFact({ label }: { readonly label: ContactReport['factorSet'] }) {
  const t = useTranslations(CONTACT_MESSAGES);
  const read = use(label);
  return read === null ? null : <KnownFact term={t('known.factorSet')}>{read}</KnownFact>;
}
