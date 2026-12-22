import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { BackLink } from '~/shared/back-link';
import { ScreenPage } from '~/shared/screen-page';
import { TAXONOMY_VIEW } from '../../../tools/taxonomy-search';
import { RUN_MESSAGES } from '../shared/run-messages';

/** Where a run was started from, and where the others are listed (task 294; `design_spec.md` §4.7). */
const RUNS_VIEW = `/taxonomy?view=${TAXONOMY_VIEW.RUNS}`;

/** A migration run's page (task 294): the way back to the runs, over the run's own title. */
export function RunPage({
  title,
  description,
  children,
}: {
  readonly title: ReactNode;
  readonly description?: ReactNode;
  readonly children: ReactNode;
}) {
  const t = useTranslations(RUN_MESSAGES);
  return (
    <ScreenPage back={<BackLink href={RUNS_VIEW}>{t('back')}</BackLink>} title={title} description={description}>
      {children}
    </ScreenPage>
  );
}

/** The page while its run is not known — loading, refused or unread: titled as what it is one of. */
export function RunUnread({ children }: { readonly children: ReactNode }) {
  const t = useTranslations('platform.taxonomy.runs');
  return <RunPage title={t('title')}>{children}</RunPage>;
}
