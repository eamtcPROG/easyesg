import { useMemo, type ReactNode } from 'react';
import { IntlProvider, type Messages } from 'use-intl';
import { CONSOLE_LOCALE, catalogueOf, messages } from '~/i18n';

/**
 * The words of one screen, beneath the console's own (task 277.2; `architecture.md` §12.5.6's task-277 row (5)).
 *
 * **Each route gives its screen's words here, so they load with the screen** and no screen's are in the first load.
 * `use-intl` takes a provider's messages whole — a nested provider replaces the ones above rather than adding to them —
 * so the console's are passed again beside the screen's; the formats, the time zone and the handlers are inherited.
 *
 * `platform` is a constant of the route's module, never an object written in its markup: a new one is a new catalogue,
 * and everything reading a word draws again.
 */
export function ScreenWords({
  platform,
  children,
}: {
  readonly platform: Partial<Messages['platform']>;
  readonly children: ReactNode;
}) {
  const words = useMemo(() => ({ ...messages, platform: catalogueOf(platform) }), [platform]);

  return (
    <IntlProvider locale={CONSOLE_LOCALE} messages={words}>
      {children}
    </IntlProvider>
  );
}
