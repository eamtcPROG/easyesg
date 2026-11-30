'use client';

import { FormSelect } from '@easyesg/ui/forms';
import { useMessages, useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import type { ContactFields } from '../../tools/contact-request';
import { CONTACT_MESSAGES } from '../shared/contact-messages';

/** Where the module names are worded — the wizard's own, so the form names a module as S-07 does. */
const MODULE_NAMES = 'organization.wizard.modules';

/**
 * S-34's module, for a signed-in member (task 69.5; `architecture.md` §12.5.6's task-69 row (3)) — optional, *none* first.
 * The modules offered are those the release words, which are the standard's: the catalogue ships with the taxonomy
 * it names (OQ-43), and the api checks the key against the registered versions all the same.
 */
export function ModuleChoice({ control }: { readonly control: Control<ContactFields> }) {
  const t = useTranslations(CONTACT_MESSAGES);
  const tModules = useTranslations(MODULE_NAMES);
  const named = useMessages().organization.wizard.modules;
  // The catalogue's keys are its modules; typed by the catalogue itself, so a key is one `tModules` can word.
  const keys = Object.keys(named) as (keyof typeof named)[];

  return (
    <FormSelect
      control={control}
      name="module"
      label={t('module.label')}
      help={t('module.help')}
      options={[
        { value: '', label: t('module.none') },
        ...keys.map((key) => ({ value: key, label: `${key} · ${tModules(key)}` })),
      ]}
    />
  );
}
