import { ContactSupport } from '@/features/public/help/contact/components/section/contact-support';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';
import { knownReaderOf } from '@/server/session/known-reader';
import { readSession } from '@/server/session/session';

/**
 * S-34 — Write to support · VI, CA · UC-182 · Focus (§4.6)
 *
 * **A shell, with the one read the amendment puts here** (`architecture.md` §12.5.6's task-77 row (10)): what a
 * signed-in reader is not asked — their name, address and organization — is asked for beside the session and handed to
 * the screen unawaited (task 275.1), because nothing under `features/public` may read a session (§5.1b as amended). A
 * visitor is handed `null`.
 * The address is handed on unawaited (Stage 4's close review, `shell-composes-only`): the section reads where the help
 * was opened from and whether S-32's *Grant temporary access* opened it, and the request's User-Agent, itself.
 */
export const generateMetadata = localizedPageTitle('help.contact');

type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ContactSupportPage({ params, searchParams }: Props) {
  // The locale first: the membership read takes its language from it. The read is the one the band already made, `cache()`d.
  const locale = await activateRequestLocale(params);
  const session = await readSession();
  return <ContactSupport reader={session === null ? null : knownReaderOf(session)} locale={locale} searchParams={searchParams} />;
}
