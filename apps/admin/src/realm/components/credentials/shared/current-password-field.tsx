import { FormPasswordField } from '@easyesg/ui/forms';
import type { Control, FieldPath, FieldPathByValue, FieldValues } from 'react-hook-form';
import { useTranslations } from 'use-intl';

/**
 * **Admission test** (`shared-admission-test`): the password card's own form and the confirmation the other two share both
 * draw it.
 *
 * The operator's current password, which every write on A-19 carries (`design_spec.md` §5.2 A-19, on task 27.5's rule: a
 * route that changes a credential from behind a session must not let a stolen session outlive the password its owner
 * reaches for). **Required, unlike S-28's**: an operator account always holds one, so an empty field is refused before a
 * request is spent on it.
 */
export function CurrentPasswordField<Values extends FieldValues>({
  control,
  name,
}: {
  readonly control: Control<Values>;
  readonly name: FieldPathByValue<Values, string> & FieldPath<Values>;
}) {
  const t = useTranslations('realm.credentials');

  return (
    <FormPasswordField
      control={control}
      name={name}
      label={t('current.label')}
      help={t('current.help')}
      autoComplete="current-password"
      revealLabel={t('show')}
      concealLabel={t('hide')}
      rules={{ required: t('current.missing') }}
    />
  );
}
