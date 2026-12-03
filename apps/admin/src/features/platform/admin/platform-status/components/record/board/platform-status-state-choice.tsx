import { PLATFORM_STATE, isPlatformState } from '@easyesg/contracts';
import { RadioGroup } from '@easyesg/ui';
import { useBoundField } from '@easyesg/ui/forms';
import type { Control } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import type { PlatformStatusFields } from '../../../tools/platform-status-fields';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';

/**
 * A-24's state, as three choices (task 233; row (1)) — §11.5's radio group, bound through `useBoundField`'s `choice`, so
 * the id, the error and the summary's link come from the form's `control` like every other field's. Its own file since
 * Stage 4's close review (`file-one-idea`); the form is its one reader.
 */
export function PlatformStatusStateChoice({ control }: { readonly control: Control<PlatformStatusFields> }) {
  const t = useTranslations(`${PLATFORM_STATUS_MESSAGES}.form`);
  const { id, error, choice } = useBoundField({
    control,
    name: 'state',
    rules: { validate: (value) => isPlatformState(value) || t('stateMissing') },
  });

  return (
    <RadioGroup
      id={id}
      label={t('stateLabel')}
      help={t('stateHelp')}
      error={error}
      name={choice.name}
      value={isPlatformState(choice.value) ? choice.value : undefined}
      onValueChange={choice.onValueChange}
      options={Object.values(PLATFORM_STATE).map((state) => ({
        value: state,
        label: t('stateOption', { state }),
        description: t('stateOptionHelp', { state }),
      }))}
    />
  );
}
