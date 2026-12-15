import type { TaxonomyConsole } from '@easyesg/contracts';
import { Select } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { MAPPING_MESSAGES } from '../shared/mapping-messages';

/** The pair whose mapping is open (task 67.6): the two versions, each chosen from those registered, kept in the address. */
export function MappingPair({
  console,
  pair,
  onPairChange,
}: {
  readonly console: TaxonomyConsole;
  readonly pair: { readonly from: string; readonly to: string };
  readonly onPairChange: (pair: { readonly from: string; readonly to: string }) => void;
}) {
  const t = useTranslations(MAPPING_MESSAGES);
  const versions = console.versions.map((version) => ({ value: version.version, label: version.version }));

  return (
    <div className="flex flex-wrap gap-[var(--space-4)]">
      <Select label={t('from')} value={pair.from} options={versions} onValueChange={(from) => onPairChange({ from, to: pair.to })} />
      <Select label={t('to')} value={pair.to} options={versions} onValueChange={(to) => onPairChange({ from: pair.from, to })} />
    </div>
  );
}
