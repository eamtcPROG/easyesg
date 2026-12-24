'use client';

import { ARIA_CURRENT } from '@easyesg/ui';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { ACCOUNT_SECTIONS } from './account-sections';
import styles from './account-compact-menu.module.css';

/**
 * The account pages' menu on a phone (`design_spec.md` §4.2, amended 21 Dec 2026; task 289) — above the title of S-27 and
 * S-28 it names the page the reader is on, and opens to the two of them.
 *
 * **Below the compact boundary alone, where the rail is not drawn**, so the pair is offered once at every width. The two
 * pages and nothing else: the workspace's sections stay in the bar's drawer (project owner, 21 Dec 2026).
 *
 * **A `<details>`**, so it opens before the page has hydrated and with no scripting at all. **Keyed by the address**,
 * which closes it once it has taken the reader somewhere: it stands in the layout, which a navigation between the two
 * pages does not remount.
 *
 * **In `shared/` because no feature owns it**: the `(account)` layout draws it over S-27 and S-28, which are two
 * features' screens.
 */
export function AccountCompactMenu() {
  const t = useTranslations('chrome.accountMenu');
  const pathname = usePathname();
  const current = ACCOUNT_SECTIONS.find((section) => section.href === pathname);

  return (
    <nav className={styles.menu} aria-label={t('label')}>
      <details key={pathname} className={styles.disclosure}>
        <summary className={styles.summary}>
          {current === undefined ? t('label') : t(current.key)}
          <ChevronDown className={styles.chevron} aria-hidden="true" />
        </summary>
        <ul className={styles.list}>
          {ACCOUNT_SECTIONS.map((section) => (
            <li key={section.key}>
              <Link
                className={styles.link}
                href={section.href}
                aria-current={section === current ? ARIA_CURRENT.PAGE : undefined}
              >
                {t(section.key)}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
