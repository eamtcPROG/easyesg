import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';
import { ScreenTabs } from '~/shared/screen-tabs';
import { ACCOUNTS_VIEW, withAccountsView, type AccountsView } from '../../tools/accounts-search';

/** In the order the row draws them, each with the address it leads to. */
const VIEWS = [ACCOUNTS_VIEW.ROSTER, ACCOUNTS_VIEW.LOG] as const;

/**
 * A-08's title over whichever of its two views is open, and whatever state that view is in (task 294; `design_spec.md`
 * §4.7) — so a log that could not be read still stands beside the way back to the accounts. The invitation control is
 * the accounts' alone, and the count waits for the roster: both arrive as the view knows them.
 */
export function AccountsPage({
  view,
  accounts,
  action,
  busy,
  children,
}: {
  readonly view: AccountsView;
  /** How many accounts there are, once the roster has been read. */
  readonly accounts?: number;
  readonly action?: ReactNode;
  readonly busy?: boolean;
  readonly children: ReactNode;
}) {
  const t = useTranslations('platform.accounts');
  return (
    <ScreenPage
      title={t('title')}
      description={t('lede')}
      fact={accounts === undefined ? undefined : t('summary', { accounts })}
      action={action}
      busy={busy}
      tabs={
        <ScreenTabs
          to="/accounts"
          current={view}
          tabs={VIEWS.map((key) => ({ key, name: t(`views.${key}`), search: withAccountsView(key) }))}
        />
      }
    >
      {children}
    </ScreenPage>
  );
}
