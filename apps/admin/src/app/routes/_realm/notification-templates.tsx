/**
 * A-17 — Notification categories and templates · PA · UC-176 · Editor + Publish (task 67.10)
 *
 * A category's behaviour — where it travels, and whether recipients may switch it off — as configuration rather than a
 * release (FR-173), published under UX-123: preview, a disclosure naming whose choice stops counting, confirm, result,
 * one-step revert. **Its wording is shown, never edited** (OQ-43): it ships in the committed catalogues with the code
 * that raises the category, and appears here rendered with example values. The screen is
 * `features/platform/notification/`; this route owns only its addressable state.
 *
 * **Every part of the view is in the URL** (UX-4): the category whose record is open.
 *
 * **The realm guard admits any operator; the api decides who reads.** A Billing Operator who follows a link here sees
 * §5.2's permission state, drawn from the api's 403.
 */
import { createFileRoute } from '@tanstack/react-router';
import { openingRead } from '~/app/opening/opening-read';
import { NotificationCategories } from '~/features/platform/notification/components/section/notification-categories';
import { notificationCategoriesQuery } from '~/features/platform/notification/queries/notification-categories';
import { readNotificationCategoriesSearch } from '~/features/platform/notification/tools/notification-categories-search';
import { ScreenWords } from '~/i18n/screen-words';
import names from '~/messages/ro/names.json';
import notificationCategories from '~/messages/ro/notification-categories.json';
import { useSearchChange } from '~/shared/search-change';

export const Route = createFileRoute('/_realm/notification-templates')({
  validateSearch: readNotificationCategoriesSearch,
  staticData: { reads: () => [openingRead(notificationCategoriesQuery())] },
  component: NotificationTemplatesRoute,
});

const WORDS = { names, notificationCategories };

function NotificationTemplatesRoute() {
  const search = Route.useSearch();
  const onSearchChange = useSearchChange(Route.useNavigate());

  return (
    <ScreenWords platform={WORDS}>
      <NotificationCategories search={search} onSearchChange={onSearchChange} />
    </ScreenWords>
  );
}
