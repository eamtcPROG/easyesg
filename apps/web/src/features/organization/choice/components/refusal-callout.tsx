import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { AdvisorRefusal } from '@/lib/advisor-refusal';
import { AskAgain } from './ask-again';
import { CHOICE_MESSAGES } from './choice-messages';

/**
 * Why S-37 was reached from inside a client (task 267; FR-197 AC-2, AC-3; UC-203 step 3; `design_spec.md` S-37's
 * amendment of 6 Oct 2026): a three-part Callout above the list — what happened, naming the client; what it means, the
 * firm no longer reaching it and the reader still signed in; and what to do.
 *
 * **Each standing its own words**, as the api's message per standing is, because each has its own remedy — wait for a
 * grant, ask the administrator for the client, or have the firm ask again. A name the address could not carry is worded
 * without one rather than left blank. It reads its own words (task 158).
 *
 * **A firm's administrator is offered the request itself** (§12.5.6's task-267 row (6)) — `askAgain`, decided by the
 * section — where anyone else is told to ask that administrator.
 */
export async function RefusalCallout({
  refusal,
  askAgain,
}: {
  readonly refusal: AdvisorRefusal;
  readonly askAgain: { readonly organizationId: string; readonly returnTo: string } | null;
}) {
  const t = await getTranslations(`${CHOICE_MESSAGES}.refused.${refusal.standing}`);
  return (
    <Callout
      intent={CALLOUT_INTENT.WARNING}
      title={refusal.clientName === null ? t('unnamed') : t('named', { client: refusal.clientName })}
      action={
        askAgain === null ? (
          <p>{t('next')}</p>
        ) : (
          <>
            <p>{t('nextAdministrator')}</p>
            <AskAgain organizationId={askAgain.organizationId} returnTo={askAgain.returnTo} />
          </>
        )
      }
    >
      <p>{t('consequence')}</p>
    </Callout>
  );
}
