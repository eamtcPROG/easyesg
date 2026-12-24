import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenPage } from '~/shared/screen-page';

/**
 * A-02's title and what the register is, over whichever state it is in (task 294) — one place, so a register that is
 * loading, refused or read is headed alike. The count is the ready arm's alone: no other arm knows it.
 */
export function RegisterPage({
  total,
  busy,
  children,
}: {
  readonly total?: number;
  readonly busy?: boolean;
  readonly children: ReactNode;
}) {
  const t = useTranslations('platform.organizations');
  return (
    <ScreenPage
      title={t('title')}
      description={t('lede')}
      fact={total === undefined ? undefined : t('summary', { total })}
      busy={busy}
    >
      {children}
    </ScreenPage>
  );
}
