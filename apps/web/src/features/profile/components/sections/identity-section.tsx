'use client';

import type { AccountProfile } from '@easyesg/contracts';
import { RecordFields, RecordSection, TextField, type PhoneCountry } from '@easyesg/ui';
import { FormPhoneField, FormTextField } from '@easyesg/ui/forms';
import { namePartIsPresent } from '@easyesg/validation';
import { Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import type { ProfileFields } from '../../tools/profile-fields';
import { PROFILE_MESSAGES } from '../shared/profile-messages';
import styles from '../styles/profile.module.css';
import { ShownName } from './shown-name';

const optional = (words: ReactNode) => <span className={styles.optional}>{words}</span>;

/**
 * Who the person is (task 52.3; FR-9 as amended; UX-137): the two name parts, the name every surface shows, the
 * optional job title and phone number, and the address they sign in with.
 *
 * **The address is shown and not edited** (§12.5.6's task-52.3 row (2)): it is how the person signs in, and a second
 * editable address would be one the platform writes to unconfirmed. It is a read-only box with a lock rather than text
 * (task 289), so it keeps its label, takes focus and can be copied. **The phone's shape is the api's to judge** — a
 * number in international form is a rule, and a rule restated as a pattern here would be a second source of truth
 * (`apps/web/CLAUDE.md`); the refusal arrives as the api's own sentence. **A name part of spaces is refused inline**,
 * because that rule is shared rather than restated: `namePartIsPresent` is the one the api's save judges by (182/6).
 */
export function IdentitySection({
  control,
  profile,
  phoneCountries,
}: {
  readonly control: Control<ProfileFields>;
  readonly profile: AccountProfile;
  readonly phoneCountries: readonly PhoneCountry[];
}) {
  const t = useTranslations(PROFILE_MESSAGES);

  return (
    <RecordSection id="identity" heading={t('identity.heading')} description={t('identity.lede')}>
      <RecordFields>
        <FormTextField
          control={control}
          name="givenName"
          label={t('identity.givenName')}
          autoComplete="given-name"
          rules={{
            required: t('identity.givenNameRequired'),
            maxLength: { value: 100, message: t('identity.nameTooLong') },
            validate: (value: string) => namePartIsPresent(value) || t('identity.nameBlank'),
          }}
        />
        <FormTextField
          control={control}
          name="familyName"
          label={t('identity.familyName')}
          autoComplete="family-name"
          rules={{
            required: t('identity.familyNameRequired'),
            maxLength: { value: 100, message: t('identity.nameTooLong') },
            validate: (value: string) => namePartIsPresent(value) || t('identity.nameBlank'),
          }}
        />
      </RecordFields>
      <ShownName profile={profile} />
      <RecordFields>
        <FormTextField
          control={control}
          name="jobTitle"
          label={t.rich('identity.jobTitle', { optional })}
          help={t('identity.jobTitleHelp')}
          autoComplete="organization-title"
          rules={{ maxLength: { value: 100, message: t('identity.jobTitleTooLong') } }}
        />
        <FormPhoneField
          control={control}
          name="phone"
          label={t.rich('identity.phone', { optional })}
          countryLabel={t('identity.phoneCountry')}
          countries={phoneCountries}
          help={t('identity.phoneHelp')}
          rules={{ maxLength: { value: 32, message: t('identity.phoneTooLong') } }}
        />
        <TextField
          label={t('identity.email')}
          help={t('identity.emailHelp')}
          value={profile.email}
          readOnly
          type="email"
          trailing={<Lock className={styles.lock} aria-hidden="true" />}
        />
      </RecordFields>
    </RecordSection>
  );
}
