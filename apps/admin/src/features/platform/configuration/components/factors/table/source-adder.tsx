import { BUTTON_VARIANT, Button, Select } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import type { VocabularyNames } from '../../../tools/editing/vocabulary-names';
import { FACTOR_MESSAGES } from '../shared/factor-messages';

/**
 * Where a source is added to a drafted revision (task 295.2; `architecture.md` §12.5.6's task-295 row (3)): **among the
 * sources the release has a name for** and the revision lacks. The calculator offers a source by its name in three
 * languages, which are the release's (OQ-43), so one it cannot name is one no organization could choose — and with none
 * left to add, that is what is said.
 */
export function SourceAdder({
  names,
  held,
  onAdd,
  onClose,
}: {
  readonly names: VocabularyNames;
  /** The sources the revision has, one taken out of it included: that one is put back from its row. */
  readonly held: readonly string[];
  readonly onAdd: (key: string) => void;
  readonly onClose: () => void;
}) {
  const t = useTranslations(`${FACTOR_MESSAGES}.add`);
  const left = names.vocabulary.sources.filter((source) => !held.includes(source.key));
  return (
    <div
      role="group"
      aria-label={t('group')}
      className="flex flex-wrap items-end justify-between gap-[var(--space-5)] rounded-[var(--radius-1)] border border-[var(--border-default)] bg-[var(--surface-sunken)] p-[var(--space-5)]"
    >
      {left.length === 0 ? (
        <p role="status" className="t-body min-w-0 flex-[1_1_20rem] text-[var(--text-body)]">
          {t('none')}
        </p>
      ) : (
        <div className="w-full sm:w-[340px]">
          <Select
            label={t('source')}
            help={t('help')}
            placeholder={t('choose')}
            value=""
            options={left.map((source) => ({ value: source.key, label: source.name }))}
            onValueChange={(key) => {
              if (key !== '') onAdd(key);
            }}
          />
        </div>
      )}
      <Button type="button" variant={BUTTON_VARIANT.SUBTLE} onClick={onClose}>
        {t('close')}
      </Button>
    </div>
  );
}
