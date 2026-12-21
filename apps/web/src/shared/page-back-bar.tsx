import { BackBar, Breadcrumb, type BreadcrumbStep, type NavLinkComponent } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';

/** The words every trail shares: the navigation's name and the bar's *Back*. */
const BREADCRUMB_MESSAGES = 'chrome.breadcrumb' as const;

/**
 * `BackBar` with this app's words and router bound (task 288; `design_spec.md` UX-139, UX-140) — `IndexView`'s
 * arrangement: a page says where it lies and where *Back* leads, and nothing else about the bar is its own.
 *
 * **Directive-free and not async**: a section draws it on the server, and a form that asks before leaving draws it in
 * the browser with the link that asks.
 *
 * **In `shared/`** because every screen beneath a section's own address stands under one.
 */
export function PageBackBar({
  back,
  trail,
  current,
  linkComponent = Link,
}: {
  /** Where *Back* leads and what a screen reader hears, which begins with the bar's own word (WCAG 2.5.3). */
  readonly back: { readonly href: string; readonly label: string };
  readonly trail: readonly BreadcrumbStep[];
  readonly current: ReactNode;
  /** A record with unsaved changes passes the link that asks first. */
  readonly linkComponent?: NavLinkComponent;
}) {
  const t = useTranslations(BREADCRUMB_MESSAGES);

  return (
    <BackBar
      href={back.href}
      text={t('back')}
      label={back.label}
      linkComponent={linkComponent}
      breadcrumb={<Breadcrumb label={t('label')} trail={trail} current={current} linkComponent={linkComponent} />}
    />
  );
}
