import { ViewTabs } from '@easyesg/ui';
import { defaultStringifySearch } from '@tanstack/react-router';
import { useTranslations } from 'use-intl';
import { ConsoleLink } from './console-link';

/**
 * A console screen's views as tabs (task 294; `design_spec.md` §4.7) — `ViewTabs` over the console's router. Each view
 * is given as the search its address carries, by the screen's own transitions, so what a tab opens is what the screen
 * itself would write; the first view's is empty, which is the screen's own address.
 *
 * **In `shared/` on that folder's admission test**: every screen of several views draws it, whichever context it
 * belongs to, and it imports nothing from `features/`.
 */
export function ScreenTabs<TKey extends string>({
  to,
  tabs,
  current,
}: {
  /** The screen's address, without its search. */
  readonly to: string;
  readonly tabs: readonly { readonly key: TKey; readonly name: string; readonly search: object }[];
  readonly current: TKey;
}) {
  const t = useTranslations('chrome');
  return (
    <ViewTabs
      label={t('views')}
      linkComponent={ConsoleLink}
      current={current}
      tabs={tabs.map((tab) => ({ key: tab.key, name: tab.name, href: `${to}${defaultStringifySearch(tab.search)}` }))}
    />
  );
}
