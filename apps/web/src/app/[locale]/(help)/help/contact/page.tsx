import { headers } from 'next/headers';
import { ContactSupport } from '@/features/public/help/contact/components/section/contact-support';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';
import { contactStartsGranting } from '@/lib/help-contact-access';
import { helpOriginOf } from '@/lib/help-origin';
import { readKnownReader } from '@/server/session/known-reader';

/**
 * S-34 — Write to support · VI, CA · UC-182 · Focus (§4.6)
 *
 * **A shell, with the one read the amendment puts here** (`architecture.md` §12.5.6's task-77 row (10)): what a
 * signed-in reader is not asked — their name, address and organization — is read beside the session and handed to the
 * screen, because nothing under `features/public` may read a session (§5.1b as amended). A visitor is handed `null`.
 * Since task 236 it hands over too where the help was opened from (`from`, UX-4) and the request's User-Agent, which the
 * section summarises as the browser that travels (§12.5.6's task-236 row (2)), and since task 238 whether S-32's *Grant
 * temporary access* opened it (`access`), which starts the support-access switch on.
 */
export const generateMetadata = localizedPageTitle('help.contact');

type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ContactSupportPage({ params, searchParams }: Props) {
  // The locale first: the membership read takes its language from it. The read is the one the band already made, `cache()`d.
  const locale = await activateRequestLocale(params);
  const [reader, { from, access }, requestHeaders] = await Promise.all([readKnownReader(), searchParams, headers()]);
  return (
    <ContactSupport
      reader={reader}
      locale={locale}
      origin={helpOriginOf(from)}
      userAgent={requestHeaders.get('user-agent')}
      startsGranting={contactStartsGranting(access)}
    />
  );
}
