/**
 * A-23 — What readers search for · PA · UC-180 · Index (task 232)
 *
 * The help centre's searches of the last thirty days for one help language, held in the URL (`?locale`): those made most
 * often, those that found nothing with what readers sent as not answered, and the searches S-32 shows as *Others searched
 * for* — chosen and removed here, live at once (`architecture.md` §12.5.6's task-232 row (4)). The screen is
 * `features/platform/help-searches/`; this route reads the address and hands it over.
 *
 * **The realm guard admits any operator; the api decides who reads and who chooses** — `content.edit` to read,
 * `content.publish` to choose. An operator without the first sees §5.2's permission state, drawn from the api's 403.
 */
import { createFileRoute } from '@tanstack/react-router';
import { openingRead } from '~/app/opening/opening-read';
import { HelpSearches } from '~/features/platform/help-searches/components/section/help-searches';
import { helpSearchesQuery } from '~/features/platform/help-searches/queries/help-searches';
import { helpSearchesLocaleOf, readHelpSearchesSearch } from '~/features/platform/help-searches/tools/help-searches-search';
import { ScreenWords } from '~/i18n/screen-words';
import helpSearches from '~/messages/ro/help-searches.json';
import { useSearchChange } from '~/shared/search-change';

export const Route = createFileRoute('/_realm/help-searches')({
  validateSearch: readHelpSearchesSearch,
  staticData: {
    reads: ({ search }) => [openingRead(helpSearchesQuery(helpSearchesLocaleOf(readHelpSearchesSearch(search))))],
  },
  component: HelpSearchesRoute,
});

const WORDS = { helpSearches };

function HelpSearchesRoute() {
  const search = Route.useSearch();
  const onSearchChange = useSearchChange(Route.useNavigate());
  return (
    <ScreenWords platform={WORDS}>
      <HelpSearches search={search} onSearchChange={onSearchChange} />
    </ScreenWords>
  );
}
