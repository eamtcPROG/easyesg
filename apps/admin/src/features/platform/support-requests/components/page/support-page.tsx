import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';
import { ScreenTabs } from '~/shared/screen-tabs';
import { SUPPORT_VIEW, withSupportView, type SupportRequestsSearch } from '../../tools/support-requests-search';
import { SUPPORT_REQUESTS_MESSAGES, type SupportViewMessages } from '../shared/support-requests-messages';

/**
 * A-22's title over whichever of its two lists is open (tasks 196, 294; `design_spec.md` §4.7). **Each list has a title
 * of its own**, since the data requests are records kept for six years where the others are a queue, so the title and
 * its description come from the open list's words and the tabs beneath them do not move.
 *
 * Both tabs are always offered — a list an operator may not read answers with its own refusal beneath them, so the
 * choice never differs from one operator to the next.
 */
export function SupportPage({
  search,
  messages,
  children,
}: {
  readonly search: SupportRequestsSearch;
  /** The open list's words. */
  readonly messages: SupportViewMessages;
  readonly children: ReactNode;
}) {
  const t = useTranslations(messages);
  const tViews = useTranslations(`${SUPPORT_REQUESTS_MESSAGES}.views`);
  return (
    <ScreenPage
      title={t('title')}
      description={t('lede')}
      tabs={
        <ScreenTabs
          to="/support-requests"
          current={search.view ?? SUPPORT_VIEW.REQUESTS}
          tabs={Object.values(SUPPORT_VIEW).map((view) => ({
            key: view,
            name: tViews(view),
            search: withSupportView(search, view),
          }))}
        />
      }
    >
      {children}
    </ScreenPage>
  );
}
