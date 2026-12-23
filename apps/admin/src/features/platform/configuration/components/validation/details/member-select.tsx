import { Select } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';

/** Stands for *none chosen* in a list, where a Select may hold no empty value. */
const WHOLE = '*';

/** One member of a list — a row of a breakdown, or a question's choice — by its name (task 295.4; OQ-43). */
export function MemberSelect({
  id,
  label,
  names,
  list,
  value,
  whole,
  error,
  onChange,
}: {
  readonly id?: string;
  readonly label: string;
  readonly names: VocabularyNames;
  readonly list: string | null;
  readonly value: string;
  /** What no member at all means, where it is a choice of its own: the question whole. */
  readonly whole?: string;
  readonly error?: string;
  readonly onChange: (member: string) => void;
}) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.details`);
  const members = names.lists.get(list ?? '') ?? [];
  return (
    <Select
      id={id}
      label={label}
      labelHidden
      placeholder={t('choose')}
      value={value === '' && whole !== undefined ? WHOLE : value}
      options={[
        ...(whole === undefined ? [] : [{ value: WHOLE, label: whole }]),
        ...members.map(({ key, name }) => ({ value: key, label: name })),
      ]}
      error={error}
      onValueChange={(chosen) => {
        if (chosen !== '') onChange(chosen === WHOLE ? '' : chosen);
      }}
    />
  );
}
