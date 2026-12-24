import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';
import { SessionEnded } from '~/realm/components/shared/session-ended';
import { REALM_READ } from '~/realm/tools/realm-read';
import { ListLoading } from '~/shared/list-loading';
import type { SearchChange } from '~/shared/search-change';
import { identityProvidersQuery } from '../../../queries/identity-providers';
import type { IdentityProvidersSearch } from '../../../tools/identity-providers-search';
import { readProvidersOutcome } from '../../../tools/providers-read';
import { IdentityProvidersPage } from '../../page/identity-providers-page';
import { ProvidersBoard } from '../board/providers-board';
import { ProvidersForbidden } from '../states/providers-forbidden';
import { ProvidersUnavailable } from '../states/providers-unavailable';

/**
 * A-18's providers region (task 67.11). **The section reads and picks the arm**: the providers, §5.2's permission
 * state for a Billing Operator, a sign-in for a session that ended, or a retry — each beneath the screen's title.
 */
export function ProvidersSection({
  search,
  onSearchChange,
}: {
  readonly search: IdentityProvidersSearch;
  readonly onSearchChange: SearchChange<IdentityProvidersSearch>;
}) {
  const t = useTranslations('platform.identityProviders');
  const query = useQuery(identityProvidersQuery());

  if (query.data === undefined) {
    return (
      <IdentityProvidersPage>
        {query.isError ? (
          <ProvidersUnavailable onRetry={() => void query.refetch()} />
        ) : (
          <ListLoading label={t('loading')} />
        )}
      </IdentityProvidersPage>
    );
  }

  const read = readProvidersOutcome(query.data);
  switch (read.kind) {
    case REALM_READ.SIGNED_OUT:
      return <SessionEnded />;
    case REALM_READ.FORBIDDEN:
      return (
        <IdentityProvidersPage>
          <ProvidersForbidden />
        </IdentityProvidersPage>
      );
    case REALM_READ.UNAVAILABLE:
      return (
        <IdentityProvidersPage>
          <ProvidersUnavailable onRetry={() => void query.refetch()} />
        </IdentityProvidersPage>
      );
    case REALM_READ.READY:
      return <ProvidersBoard providers={read.providers} search={search} onSearchChange={onSearchChange} />;
  }
}
