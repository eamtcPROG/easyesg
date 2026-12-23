import { useQuery } from '@tanstack/react-query';
import { API_OUTCOME, type TaxonomyConsole } from '@easyesg/contracts';
import { useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { mappingProposalQuery } from '../../../queries/taxonomy-console';
import { MappingEditor } from '../editor/mapping-editor';
import { MappingPair } from '../pair/mapping-pair';
import { MAPPING_MESSAGES } from '../shared/mapping-messages';
import { MappingNoPair } from '../states/mapping-no-pair';

/**
 * UC-76 on A-04 (task 67.6; FR-67; 182/39, 182/40): the pair whose mapping is open — chosen from the registered versions
 * and kept in the address — and its editor, over the mapping in force or, where none is, the api's proposal from the
 * two versions' shapes. **The section reads the proposal and picks the arm**; the pair's choice, the editor and the
 * no-pair state draw what they are handed. **The editor is keyed by the pair and the revision it opened on**, so a
 * save — or a colleague's, which the api refuses this one over — remounts it with what is in force.
 */
export function MappingRegion({
  console,
  pair,
  onPairChange,
}: {
  readonly console: TaxonomyConsole;
  readonly pair: { readonly from: string; readonly to: string } | null;
  readonly onPairChange: (pair: { readonly from: string; readonly to: string }) => void;
}) {
  const t = useTranslations(MAPPING_MESSAGES);
  const stored = pair === null ? undefined : console.mappings.find((mapping) => mapping.from === pair.from && mapping.to === pair.to);
  const proposal = useQuery({ ...mappingProposalQuery(pair ?? { from: '', to: '' }), enabled: pair !== null });
  const proposed = proposal.data?.status === API_OUTCOME.Ok ? proposal.data.value : null;

  return (
    <ScreenCard id="taxonomy-mapping" title={t('title')} description={t('lede')}>
      <ScreenCardBody>
        {pair === null ? (
          <MappingNoPair />
        ) : (
          <>
            <MappingPair console={console} pair={pair} onPairChange={onPairChange} />
            <MappingEditor
              key={`${pair.from}_${pair.to}_${stored?.revision ?? 0}`}
              pair={pair}
              initial={stored ?? proposed}
              revision={stored?.revision ?? 0}
              proposal={proposed}
            />
          </>
        )}
      </ScreenCardBody>
    </ScreenCard>
  );
}
