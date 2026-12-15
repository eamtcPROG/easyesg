import { Suspense } from 'react';
import { HelpCentre } from '@/features/public/help/centre/components/section/help-centre';
import { HelpCentreLoading } from '@/features/public/help/centre/components/section/help-centre-loading';
import { generateHelpCentreMetadata } from '@/features/public/help/centre/components/section/help-centre-metadata';
import { activateRequestLocale, type LocaleParams } from '@/i18n/page';
import { knownReaderOf } from '@/server/session/known-reader';
import { readSession } from '@/server/session/session';

/**
 * S-32 — Help centre · VI, CA · UC-180 · Index (§4.6), as artboards 01 and 02 draw it (task 227)
 *
 * **This file is a shell** (`shell-composes-only`), **with the one read the amendment puts here** (`architecture.md`
 * §12.5.6's task-77 row (10)): the session, since nothing under `features/public` reads one. A visitor is handed `null`;
 * a signed-in reader, whom the opening greets by name, is asked for here and handed down unawaited, so the section's own
 * reads start beside that one rather than after it (task 275.1). It pins the locale and hands the
 * section the address unawaited — a topic, words, the help's language and, since task 235, where the reader opened the
 * help from (UX-4) — which the section reads inside the boundary. `HelpCentre` reads and decides the
 * arm; the boundary's fallback is the screen's shape.
 */
type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = generateHelpCentreMetadata;

export default async function HelpCentrePage({ params, searchParams }: Props) {
  const page = await activateRequestLocale(params);
  const session = await readSession();
  return (
    <Suspense fallback={<HelpCentreLoading />}>
      <HelpCentre
        page={page}
        searchParams={searchParams}
        reader={session === null ? null : knownReaderOf(session)}
      />
    </Suspense>
  );
}
