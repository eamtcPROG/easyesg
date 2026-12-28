import type { ReactNode } from 'react';
import { MarketingFrame } from '@/features/public/marketing/components/frame/marketing-frame';
import { activateRequestLocale, type LocaleParams } from '@/i18n/page';

/**
 * The marketing home's chrome — its own since task 305; the legal documents beside it keep the public band.
 *
 * `(public)` is the **only** part of the application the framework may cache. §14.2 names the exception
 * precisely: "fully static, tenant-independent content". Everywhere else a cache key that knows
 * nothing of organization_id would leak a rendered page across tenants ABOVE the RLS boundary of
 * AD-2. **The caching is static rendering, not `"use cache"`** (task 74.4; §14.2 amended
 * 23 Oct 2026): the directive needs the application-wide Cache Components flag and stays banned
 * here too. So this layout forces nothing — every other group forces `force-dynamic` itself — and the
 * marketing home is prerendered and revalidated. `e2e/web/static-rendering.spec.ts` is the gate.
 *
 * **A group with one page**, so that the page's chrome is a layout's as every other screen's is, and the page composes
 * its sections alone.
 */
export default async function MarketingLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: LocaleParams;
}) {
  // **The locale pinned here too, or nothing in the zone is static** (task 74.4). Next renders a layout beside its page
  // rather than before it, so the root layout's pin does not reach this one, and the header's `getTranslations` would
  // otherwise resolve the locale from the request's headers — which makes every page beneath dynamic, the home
  // included, with no error and no warning. Found by reading the build's route table, which drew `/[locale]` as `ƒ`.
  await activateRequestLocale(params);

  return <MarketingFrame>{children}</MarketingFrame>;
}
