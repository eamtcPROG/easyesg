/**
 * A-03 — Content and translation console · PA · UC-71 … UC-74 · Editor + Publish (task 67.5)
 *
 * FR-61's content — help topics, articles, plan copy — drafted per locale, sent to review, and published as a reviewed
 * set with each locale's sign-off, under UX-123; FR-64's queue; and which built locales are offered (FR-63). All three
 * locales are separately authored — machine translation is prohibited, and Romanian is the source. The screen is
 * `features/platform/localization/`; this route owns only its addressable state.
 *
 * **Every part of the view is in the URL** (UX-4): which of the three views is open (task 294), the open
 * item, a new item's kind, the publication dialogue.
 *
 * **The realm guard admits any operator; the api decides who reads** — an operator whose roles hold no content
 * permission sees §5.2's permission state, drawn from the api's 403.
 */
import { createFileRoute } from '@tanstack/react-router';
import { openingRead } from '~/app/opening/opening-read';
import { ContentConsoleScreen } from '~/features/platform/localization/components/section/content-console';
import { contentConsoleQuery } from '~/features/platform/localization/queries/content-console';
import { readContentConsoleSearch } from '~/features/platform/localization/tools/content-console-search';
import { ScreenWords } from '~/i18n/screen-words';
import content from '~/messages/ro/content.json';
import names from '~/messages/ro/names.json';
import { useSearchChange } from '~/shared/search-change';

export const Route = createFileRoute('/_realm/content/')({
  validateSearch: readContentConsoleSearch,
  staticData: { reads: () => [openingRead(contentConsoleQuery())] },
  component: ContentConsoleRoute,
});

const WORDS = { content, names };

function ContentConsoleRoute() {
  const search = Route.useSearch();
  const onSearchChange = useSearchChange(Route.useNavigate());

  return (
    <ScreenWords platform={WORDS}>
      <ContentConsoleScreen search={search} onSearchChange={onSearchChange} />
    </ScreenWords>
  );
}
