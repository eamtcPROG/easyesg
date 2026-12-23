import type { ClientAccessEntry } from '@easyesg/contracts';
import { StatusChip } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { relationshipMeaningOf } from '../../tools/advisor-access';
import { RELATIONSHIP_MESSAGES } from './relationship-messages';

/**
 * Where one firm or monitoring organization stands with this organization, in a row's State cell and beside a page's
 * title. The three states a client is shown: a relationship that has ended leaves its list.
 *
 * In `shared/` because both tables and both pages draw it.
 */
export function RelationshipChip({ state }: { readonly state: ClientAccessEntry['state'] }) {
  const t = useTranslations(`${RELATIONSHIP_MESSAGES}.states`);
  return <StatusChip meaning={relationshipMeaningOf(state)}>{t(state)}</StatusChip>;
}
