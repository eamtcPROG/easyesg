'use client';

import type { AccountMembership } from '@easyesg/contracts';
import { TextLink } from '@easyesg/ui';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { Link, useRouter } from '@/i18n/navigation';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice, type Notice } from '@/lib/notice';
import { ROUTES } from '@/lib/routes';
import { FocusCard } from '@/shared/focus-card';
import { RecordNotice } from '@/shared/record-notice';
import { chooseOrganizationAction } from '../actions/actions';
import { CHOICE_MESSAGES } from './choice-messages';
import { OrganizationTile } from './organization-tile';
import styles from './choice.module.css';

/**
 * S-37's list, each organization's row the choice itself (task 83.3; `design_spec.md` S-37), and since task 287 one card
 * of them, a row apiece, with the way to create another beneath.
 *
 * **A Client Component for the pending state and the refusal, and for nothing else.** Choosing is a
 * Server Action that redirects when it succeeds, so the one outcome this component ever holds is a
 * failure: the organization no longer counts the reader among its members, or no answer arrived. It is
 * shown in the API's own words (NFR-79), and the list is read again, so an organization that has just
 * removed the reader is no longer offered.
 *
 * **Every row waits on any choice**, because a second choice sent while the first is on its way would race
 * it to the session, and the reader could not tell which one won.
 *
 * It takes the memberships as read, not a projection of them (`section-pass-what-was-read`), and **its words
 * are its own** (task 158): the list's name and the unreachable copy from S-37's namespace, the role names
 * from `organization.access.roles` — which stays a literal, as at its other readers, until someone decides
 * that namespace's feature-level home (`shared-namespace-declared-once`).
 */
export function OrganizationChoices({
  memberships,
  returnTo,
}: {
  readonly memberships: readonly AccountMembership[];
  /** The address S-37 was reached with, for the action to judge — never followed here. */
  readonly returnTo?: string;
}) {
  const t = useTranslations(CHOICE_MESSAGES);
  const roles = useTranslations('organization.access.roles');
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [refusal, setRefusal] = useState<Notice | null>(null);

  const choose = (organizationId: string) => {
    setRefusal(null);
    startTransition(async () => {
      const failure = await answerOrUnreachable(chooseOrganizationAction({ organizationId, returnTo }));
      // A success does not reach this line: Next hands a redirecting action's caller a rejected promise for
      // its `RedirectBoundary`, which remounts this screen away. The check is for the type alone — and it is
      // safe here only because S-37 unmounts on the way out, where the switch's provider does not (task 83.2).
      if (failure === undefined) return;
      setRefusal(
        failureNotice({
          outcome: failure,
          unreachable: { title: t('unreachable.title'), body: t('unreachable.body') },
        }),
      );
      // Read again after an answer alone: with no connection a refresh is a page load, which would lose this screen.
      if (failure.status !== API_OUTCOME.Unreachable) router.refresh();
    });
  };

  return (
    <>
      <RecordNotice notice={refusal} />
      <FocusCard
        head={
          <ul className={styles.choices} aria-label={t('listLabel')}>
            {memberships.map((membership) => (
              <li key={membership.id}>
                <button
                  type="button"
                  className={styles.choice}
                  disabled={pending}
                  onClick={() => choose(membership.organizationId)}
                >
                  <OrganizationTile name={membership.organizationName} />
                  <span className={styles.words}>
                    <span className={styles.name}>{membership.organizationName}</span>
                    <span className={styles.role}>{roles(membership.role)}</span>
                  </span>
                  <ChevronRight className={styles.arrow} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        }
        beneath={
          <TextLink asChild>
            <Link href={ROUTES.CREATE_ORGANIZATION}>{t('createAnother')}</Link>
          </TextLink>
        }
      />
    </>
  );
}
