import type { Locale } from '@easyesg/i18n';
import { FocusColumn, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { targetLocale } from '@/features/identity/shared/tools/post-sign-in';
import { Link, redirect } from '@/i18n/navigation';
import { REFUSED_VIA, refusalFromSearch } from '@/lib/client-refusal';
import { ROUTES } from '@/lib/routes';
import { readMemberships } from '@/server/data/memberships';
import { destinationForHeldSession } from '@/server/session/post-sign-in';
import { askAgainFrom, choiceReturn, rendersChoice, type ChoiceSearch } from '../tools/choice-arrival';
import { CHOICE_MESSAGES } from './choice-messages';
import { OrganizationChoices } from './organization-choices';
import { RefusalCallout } from './refusal-callout';
import styles from './choice.module.css';

/**
 * S-37's one region (task 83.3; `design_spec.md` S-37): whether the screen applies at all, and the
 * reader's organizations to choose among when it does (`section-reads-parts-render`).
 *
 * **§4.3's branch decides, not this screen.** `destinationForHeldSession` is that branch over the session
 * this request arrived with, so a reader with an organization already resolved, one who belongs to
 * nothing, one still completing setup and one whose memberships could not be read are each sent where the
 * branch sends them — S-05, S-04, S-36, S-35 — and only *several, none chosen* renders here. Both reads
 * go through `readMemberships()`'s per-request cache, which the global tier above has already filled, so
 * the list below is the answer the branch judged and no second call is made.
 *
 * **A firm's person taken out of a client lands here whatever the branch answers for an organization** (task 267;
 * S-37's amendment of 6 Oct 2026, FR-197 AC-3): with `?refused=` it renders over S-05 too — one organization left, the
 * firm, not yet chosen while the session still names the client — because the reason is owed and S-37 is where it is
 * said. Every other answer, a setup, the terms or a read that failed, still comes first. The list is the same; the
 * subtitle no longer says *several*.
 *
 * **It resolves only the words it renders itself** — the heading, the subtitle and the way to create another
 * organization. The list is a Client Component that reads its own, role names included (task 158); it used
 * to take them all as props from here.
 */
export async function ChooseOrganizationSection({
  searchParams,
  locale,
}: {
  readonly searchParams: Promise<ChoiceSearch>;
  readonly locale: Locale;
}) {
  const [target, memberships, t, search] = await Promise.all([
    destinationForHeldSession(),
    readMemberships(),
    getTranslations(CHOICE_MESSAGES),
    searchParams,
  ]);

  const refusal = refusalFromSearch(search);

  if (!rendersChoice({ href: target.href, refused: refusal !== null })) {
    redirect({ href: target.href, locale: targetLocale(target, locale) });
    return null;
  }
  // The branch answers S-37 only over a list it could read — this same cached list — so `null` is not a
  // state that reaches here; the check is for the type.
  if (memberships === null) return null;

  return (
    <FocusColumn>
      <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
      {refusal === null ? null : (
        <div className={styles.refusal}>
          <RefusalCallout
            refusal={refusal}
            // Only a firm is asked again (task 267 row (6)); a monitor's officer has nothing to press (task 248.2).
            askAgain={
              refusal.via === REFUSED_VIA.ADVISOR ? askAgainFrom({ memberships, standing: refusal.standing }) : null
            }
          />
        </div>
      )}
      <p className={`t-body ${styles.subtitle}`}>{t(refusal === null ? 'subtitle' : 'subtitleAfterRefusal')}</p>
      <OrganizationChoices memberships={memberships} returnTo={choiceReturn({ search, refusal })} />
      <p className={`t-body ${styles.create}`}>
        <TextLink asChild>
          <Link href={ROUTES.CREATE_ORGANIZATION}>{t('createAnother')}</Link>
        </TextLink>
      </p>
    </FocusColumn>
  );
}
