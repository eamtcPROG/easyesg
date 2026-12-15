import { LOCALES, type Locale } from '@easyesg/i18n';
import { readLocaleOffer } from './locale-offer';

/**
 * The offer handed from `proxy.ts` to the render of the same request (task 274; `architecture.md` §12.5.6's task-274
 * row (4)), its name and its form declared once for the two sides that must agree on them: the proxy that writes it and
 * `OfferedLocalesScope`, which reads it for the dynamic groups' language choices.
 *
 * **The proxy and the pages are separate bundles that share no module state**, so without it each asked `GET /locales`
 * on its own. The proxy sets it on the incoming request, replacing a header of this name the browser sent.
 */
export const OFFERED_LOCALES_HEADER = 'x-easyesg-offered-locales';

const SEPARATOR = ',';

export function offeredLocalesToHeader(offered: readonly Locale[]): string {
  return offered.join(SEPARATOR);
}

/**
 * **Every built locale where there is no readable offer** — an address the proxy's matcher leaves out, one with a dot
 * in it, is rendered with no header of the proxy's. There a browser's own would be read, which is why it goes through
 * the api's answer's reader: whatever it says, the list is made of this build's locales and draws one reader's menus.
 */
export function offeredLocalesFromHeader(value: string | null): readonly Locale[] {
  return readLocaleOffer({ locales: value?.split(SEPARATOR) }) ?? LOCALES;
}
