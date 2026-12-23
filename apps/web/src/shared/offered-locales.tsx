'use client';

import { LOCALES, type Locale } from '@easyesg/i18n';
import { createContext, use, type ReactNode } from 'react';

/**
 * **Every built locale where no layout says otherwise** — the public zone's answer (task 252; `architecture.md`
 * §12.5.6's task-252 row (3)): the marketing home is prerendered and the legal pages share its layout, so nothing there
 * can read the offer, and a choice not offered lands on the source locale's address through the proxy.
 */
const OfferedLocalesContext = createContext<readonly Locale[]>(LOCALES);

/**
 * The locales the platform offers, handed to every language choice beneath a dynamic group (task 252; row (3)) —
 * `OfferedLocalesScope` reads them off the request and renders this. A context rather than a prop because the choices sit
 * at every depth of three chromes and S-27, and none of the components between them has any business with the list.
 *
 * **In `shared/` because the chrome's language choices and S-27's both read it.**
 */
export function OfferedLocalesProvider({
  locales,
  children,
}: {
  readonly locales: readonly Locale[];
  readonly children: ReactNode;
}) {
  return <OfferedLocalesContext value={locales}>{children}</OfferedLocalesContext>;
}

/** The locales a language choice may list: the offer where a dynamic group read it, every built locale elsewhere. */
export function useOfferedLocales(): readonly Locale[] {
  return use(OfferedLocalesContext);
}
