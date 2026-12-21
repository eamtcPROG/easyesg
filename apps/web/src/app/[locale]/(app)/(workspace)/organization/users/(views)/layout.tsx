import type { ReactNode } from 'react';
import { AccessFrame } from '@/features/organization/access/components/frame/access-frame';
import { activateRequestLocale, type LocaleParams } from '@/i18n/page';

/**
 * S-16's four views under one title and one row of tabs (task 289; `design_spec.md` S-16) — a route group, so the tabs
 * are drawn once and kept while the reader moves between the views, and so a firm's page and a monitoring organization's,
 * which lie beneath these addresses, are drawn without them.
 */
export default async function AccessViewsLayout({
  children,
  params,
}: {
  readonly children: ReactNode;
  readonly params: LocaleParams;
}) {
  await activateRequestLocale(params);
  return <AccessFrame>{children}</AccessFrame>;
}
