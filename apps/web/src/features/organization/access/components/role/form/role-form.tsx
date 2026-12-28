'use client';

import { MEMBERSHIP_ROLE } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT, RadioGroup } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice, successNotice } from '@/lib/notice';
import { changeMemberRoleAction } from '../../../actions/actions';
import type { MemberRow } from '../../../tools/access';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { NOTICE_REGION } from '../../../tools/access-state';
import { useAccess } from '../../shared/access-context';
import { AccessDialog } from '../../shared/access-dialog';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import styles from '../../styles/access.module.css';

/** The roles in the order a reader weighs them: what a colleague usually needs first, the whole of it last. */
const ROLES = [MEMBERSHIP_ROLE.VIEWER, MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR] as const;

type Role = MemberRow['role'];

/**
 * UC-62's and UC-64's choice (task 289): the three roles, each with what it may do — the sentence a select in a table
 * cell had no room for — the person's own chosen as the page was read.
 *
 * **A saved role closes the dialogue and is reported at the list's head**; a refusal is the api's, rendered as received
 * above the choice it refused, as the reminder's and the clients' are. **An unchanged choice closes it and asks
 * nothing**: there is no change for the api to record.
 *
 * One value and no validation — one role is always chosen — so it is a state here and not a form library's.
 */
export function RoleForm({ row }: { readonly row: MemberRow }) {
  const t = useTranslations(`${ACCESS_MESSAGES}.roleDialog`);
  const tAccess = useTranslations(ACCESS_MESSAGES);
  const tCommon = useTranslations('identity');
  const formId = useId();
  const [role, setRole] = useState<Role>(row.role);
  const [pending, startTransition] = useTransition();
  const { starting, report, closePanel } = useAccess();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (role === row.role) {
      closePanel();
      return;
    }
    starting();
    startTransition(async () => {
      const result = await answerOrUnreachable(changeMemberRoleAction({ membershipId: row.id, role }));
      if (result.status === API_OUTCOME.Ok) {
        // Reported first, then closed: the dialogue's closing clears only a notice of its own region.
        report({
          region: NOTICE_REGION.LIST,
          ...successNotice({
            copy: {
              title: tAccess('roleChanged', { email: row.email, role: tAccess(`roles.${role}`) }),
              body: tAccess('notice.body'),
            },
            action: tAccess('notice.action'),
          }),
        });
        closePanel();
        return;
      }
      report({
        region: NOTICE_REGION.ROLE,
        ...failureNotice({
          outcome: result,
          unreachable: { title: tCommon('unreachable.title'), body: tCommon('unreachable.body') },
        }),
      });
    });
  };

  return (
    <AccessDialog
      panel={ACCESS_PANEL.ROLE}
      title={t('heading', { name: row.displayName })}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={closePanel}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} busy={pending}>
            {t('submit')}
          </Button>
        </>
      }
    >
      <p className={`t-body ${styles.lede}`}>{t('intro', { email: row.email })}</p>
      {/* `onSubmit` and not a form action: React resets a form once its action has run, and a refused change would be
          answered over a choice no longer drawn. `post` keeps a submit the browser makes out of the address (task 96). */}
      <form id={formId} method="post" onSubmit={submit} className={styles.dialogForm}>
        <RadioGroup
          label={t('legend')}
          labelHidden
          value={role}
          // The group hands back the raw option value, which is one of the three it was given.
          onValueChange={(chosen) => setRole(chosen as Role)}
          options={ROLES.map((option) => ({
            value: option,
            label: tAccess(`roles.${option}`),
            description: tAccess(`roleDescriptions.${option}`),
          }))}
        />
      </form>
    </AccessDialog>
  );
}
