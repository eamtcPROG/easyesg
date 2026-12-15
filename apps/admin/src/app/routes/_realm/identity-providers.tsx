/**
 * A-18 — Identity provider configuration · PA · UC-70 · Record (task 67.11)
 *
 * Registering, enabling, disabling and rotating the client id of the social providers FR-2 names, with no redeploy
 * (FR-82). **A provider has two halves and the screen keeps them apart** (project owner, 14 Sep 2026): its
 * behaviour, which an operator edits here, and its client secret, which the server's environment holds and this
 * screen reports on — held or not, and where it is set — without ever reading it back. **The secret in the
 * environment is a recorded deviation from NFR-69, not compliance with it** (§12.5.6's task-24 configuration row),
 * and task 154 moves it into the secret manager. Disabling
 * names who it reaches (UX-70). The screen is `features/platform/admin/identity-providers/`; this route owns only
 * its addressable state.
 *
 * **Every part of the view is in the URL** (UX-4): the provider whose record is open.
 *
 * **The realm guard admits any operator; the api decides who reads.** A Billing Operator who follows a link here
 * sees §5.2's permission state, drawn from the api's 403.
 */
import { createFileRoute } from '@tanstack/react-router';
import { openingRead } from '~/app/opening/opening-read';
import { IdentityProviders } from '~/features/platform/admin/identity-providers/components/section/identity-providers';
import { identityProvidersQuery } from '~/features/platform/admin/identity-providers/queries/identity-providers';
import { readIdentityProvidersSearch } from '~/features/platform/admin/identity-providers/tools/identity-providers-search';
import { ScreenWords } from '~/i18n/screen-words';
import identityProviders from '~/messages/ro/identity-providers.json';
import names from '~/messages/ro/names.json';
import { useSearchChange } from '~/shared/search-change';

export const Route = createFileRoute('/_realm/identity-providers')({
  validateSearch: readIdentityProvidersSearch,
  staticData: { reads: () => [openingRead(identityProvidersQuery())] },
  component: IdentityProvidersRoute,
});

const WORDS = { identityProviders, names };

function IdentityProvidersRoute() {
  const search = Route.useSearch();
  const onSearchChange = useSearchChange(Route.useNavigate());

  return (
    <ScreenWords platform={WORDS}>
      <IdentityProviders search={search} onSearchChange={onSearchChange} />
    </ScreenWords>
  );
}
