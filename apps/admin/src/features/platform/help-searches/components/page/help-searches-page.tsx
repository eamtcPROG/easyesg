import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';
import { HELP_SEARCHES_MESSAGES } from '../searches/shared/help-searches-messages';

/**
 * A-23's title over its states and its board (tasks 232, 294) — what it lists and that no search names its reader, with
 * the window read and the help language at the title's end once there is an answer to say them of.
 */
export function HelpSearchesPage({
  fact,
  action,
  children,
}: {
  /** The window the searches were read over. */
  readonly fact?: ReactNode;
  /** The help language's choice. */
  readonly action?: ReactNode;
  readonly children: ReactNode;
}) {
  const t = useTranslations(HELP_SEARCHES_MESSAGES);
  return (
    <ScreenPage title={t('title')} description={t('lede')} fact={fact} action={action}>
      {children}
    </ScreenPage>
  );
}
