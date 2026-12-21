'use client';

import type { ComponentPropsWithRef } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { helpOriginFrom, helpOriginQuery } from '@/lib/help-origin';
import { ROUTES } from '@/lib/routes';

/**
 * *Write to support*, from wherever the reader is (task 288; `design_spec.md` §4.2) — S-34, told the screen it was
 * pressed on as the bands' *Help centre* tells the help (`help-centre-link.tsx`), so a request written from a report's
 * module starts with that report named. **In `shared/`**: the account menu and the compact drawer both draw it.
 */
export function SupportLink(anchor: Omit<ComponentPropsWithRef<typeof Link>, 'href'>) {
  const pathname = usePathname();
  return <Link {...anchor} href={{ pathname: ROUTES.HELP_CONTACT, query: helpOriginQuery(helpOriginFrom(pathname)) }} />;
}
