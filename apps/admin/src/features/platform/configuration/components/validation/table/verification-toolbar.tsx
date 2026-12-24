import { useFormatter, useTranslations } from 'use-intl';
import type { EditedRow } from '../../../tools/editing/edited-rows';
import type { VerificationRule } from '../../../tools/validation/verification-rules';
import { countVerifications, verificationShows, type VerificationShow } from '../../../tools/validation/verification-table';
import { RulesToolbar } from '../../shared/table/rules-toolbar';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';

/** What stands over the verification rules: a question to find, which rules by their result, and one more. */
export function VerificationToolbar({
  rows,
  show,
  search,
  onShow,
  onSearch,
  onAdd,
}: {
  readonly rows: readonly EditedRow<VerificationRule>[];
  readonly show: VerificationShow;
  readonly search: string;
  readonly onShow: (show: VerificationShow) => void;
  readonly onSearch: (search: string) => void;
  readonly onAdd: () => void;
}) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.toolbar`);
  const format = useFormatter();
  return (
    <RulesToolbar
      search={{ label: t('search'), value: search, onChange: onSearch }}
      show={{
        label: t('show'),
        value: show,
        options: verificationShows(rows, show).map((value) => ({
          value,
          label: t(`shows.${value}`),
          count: format.number(countVerifications(rows, value), 'integer'),
        })),
        onChange: onShow,
      }}
      add={{ label: t('add'), onAdd }}
    />
  );
}
