import type { SearchChange } from '~/shared/search-change';
import type { RulesSearch } from '../../tools/address/rules-search';
import { RulesPage } from '../page/rules-page';
import { RulesReading } from './rules-reading';

/**
 * A-05 — factor sets, thresholds, validation rules (tasks 67.8, 295; UC-80 … UC-82; `design_spec.md` §5.2 A-05): the
 * page, which stands whatever the readings answer, and the open view inside it.
 */
export function RulesConsoleSection(addressed: {
  readonly search: RulesSearch;
  readonly onSearchChange: SearchChange<RulesSearch>;
}) {
  return (
    <RulesPage search={addressed.search}>
      <RulesReading {...addressed} />
    </RulesPage>
  );
}
