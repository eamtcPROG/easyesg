'use client';

import { DISCLOSURE_STATE, type DisclosureField } from '@easyesg/contracts';
import { Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { notAvailableWrite } from '../../../tools/values';
import { useAutosaveActions } from '../../providers/autosave-context';
import { Declaration } from '../controls/declaration';
import { FIELD_MESSAGES, SITE_MESSAGES } from '../shared/step-messages';

/**
 * UX-15's declaration for a site (task 292; UC-31, FR-32): one for the card, asking which of its five questions cannot be
 * answered and why. What it writes is that field's own declaration, as if the field had offered it.
 */
export function SiteDeclaration({ fields }: { readonly fields: readonly DisclosureField[] }) {
  const t = useTranslations(SITE_MESSAGES);
  const tField = useTranslations(FIELD_MESSAGES);
  const { change } = useAutosaveActions();
  const [chosen, setChosen] = useState('');
  const open = fields.filter((field) => field.state !== DISCLOSURE_STATE.NOT_AVAILABLE);
  const declared = open.find((field) => field.elementKey === chosen);
  if (open.length === 0) return null;

  return (
    <Declaration
      words={t('declare')}
      ready={declared !== undefined}
      onConfirm={(reason) => {
        if (declared !== undefined) change(notAvailableWrite(declared, reason));
      }}
      onClose={() => setChosen('')}
    >
      <Select
        label={t('declaredField')}
        placeholder={tField('choose')}
        options={open.map((field) => ({ value: field.elementKey, label: field.label ?? tField('unnamed') }))}
        value={chosen}
        onValueChange={setChosen}
      />
    </Declaration>
  );
}
