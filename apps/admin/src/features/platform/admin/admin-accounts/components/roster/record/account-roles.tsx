import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ADMIN_PERMISSION,
  ADMIN_ROLE,
  ADMIN_ROSTER_KIND,
  ADMIN_STANDING,
  API_OUTCOME,
  type AdminRosterRow,
  type ConsoleRole,
} from '@easyesg/contracts';
import { Button, useDismissible } from '@easyesg/ui';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { adminSessionQuery } from '~/realm/queries/session';
import { changeConsoleRoles } from '../../../queries/account-actions';
import { ADMIN_ROSTER_QUERY_KEY } from '../../../queries/admin-roster';
import { SYSTEM_AUDIT_LOG_QUERY_KEY } from '../../../queries/system-audit-log';
import { CONSOLE_ROLE_LABEL } from '../../../tools/console-role-labels';
import {
  ROLE_DRAFT_OUTCOME,
  standingOutcome,
  type RoleDraftOutcome,
} from '../../../tools/role-draft-state';
import { ConsoleRolesChoice } from '../shared/console-roles-choice';

interface RolesDraft {
  readonly roles: ConsoleRole[];
}

/**
 * The console roles an account holds, in its record (task 67.13; FR-80 behaviour 10, AC-9; §12.5.6's task-67.13 row) —
 * read by everyone who opens the record, and changed here by an administrator whose roles let them assign, for another
 * Platform Administrator's account that is not removed. **One's own roles are read-only**: another administrator
 * changes them, which the api refuses otherwise anyway. A Billing Operator holds none, the realm being its authority.
 *
 * **The choice is a bound form**, `ConsoleRolesChoice` through `Controller` as the invitation form binds it, so its
 * error is the field's rule rather than a hand-kept `error=`. The last save's outcome is one value beside it, holding the
 * roles it answered (`role-draft-state.ts`): a notice stands only while the choice is still that one, so changing the
 * choice retires a *saved* notice without a second write. **No `FormSummary`**: the form has one control, and its error
 * stands beside it, so a summary would repeat the one message a line away.
 */
export function AccountRoles({ row, operatorId }: { readonly row: AdminRosterRow; readonly operatorId: string }) {
  const t = useTranslations('platform.accounts.consoleRoles');
  const queryClient = useQueryClient();
  const { data: operator } = useQuery(adminSessionQuery);
  const { control, handleSubmit } = useForm<RolesDraft>({
    mode: 'onChange',
    defaultValues: { roles: [...row.consoleRoles] },
  });
  const roles = useWatch({ control, name: 'roles' });
  const [outcome, setOutcome] = useState<RoleDraftOutcome | null>(null);
  const standing = standingOutcome({ outcome, roles });
  const failure = standing?.kind === ROLE_DRAFT_OUTCOME.REFUSED ? standing.failure : null;
  const [shownFailure, dismissFailure] = useDismissible(failure);

  const { mutate: save, isPending } = useMutation({
    mutationFn: changeConsoleRoles,
    onSuccess: async (answer, sent) => {
      if (answer.status !== API_OUTCOME.Ok) {
        setOutcome({ kind: ROLE_DRAFT_OUTCOME.REFUSED, roles: sent.roles, failure: answer });
        return;
      }
      setOutcome({ kind: ROLE_DRAFT_OUTCOME.SAVED, roles: sent.roles });
      // The log gains this write's entry behind the button; only the roster, whose row this form edits, is waited for.
      void queryClient.invalidateQueries({ queryKey: SYSTEM_AUDIT_LOG_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ADMIN_ROSTER_QUERY_KEY });
    },
  });

  if (row.role !== ADMIN_ROLE.PLATFORM_ADMINISTRATOR) {
    return <p className="t-caption text-[var(--text-muted)]">{t('notForBilling')}</p>;
  }

  const editable =
    row.kind === ADMIN_ROSTER_KIND.ACCOUNT &&
    row.standing !== ADMIN_STANDING.REMOVED &&
    row.id !== operatorId &&
    (operator?.permissions.includes(ADMIN_PERMISSION.ACCOUNT_ROLES_ASSIGN) ?? false);

  if (!editable) {
    return (
      <section aria-labelledby={`roles-${row.id}`} className="flex flex-col gap-[var(--space-2)]">
        <h3 id={`roles-${row.id}`} className="t-label">
          {t('heading')}
        </h3>
        <ul className="t-body flex flex-col gap-[var(--space-1)]">
          {row.consoleRoles.map((role) => (
            <li key={role}>{t(`roles.${CONSOLE_ROLE_LABEL[role]}.name`)}</li>
          ))}
        </ul>
        {row.id === operatorId ? <p className="t-caption text-[var(--text-muted)]">{t('ownNote')}</p> : null}
      </section>
    );
  }

  const submit = handleSubmit((draft) => {
    setOutcome(null);
    save({ accountId: row.id, roles: draft.roles });
  });

  return (
    <form method="post" noValidate className="flex flex-col gap-[var(--space-3)]" onSubmit={(event) => void submit(event)}>
      <Controller
        control={control}
        name="roles"
        rules={{ validate: (chosen) => chosen.length > 0 || t('noneChosen') }}
        render={({ field, fieldState }) => (
          <ConsoleRolesChoice
            value={field.value}
            onChange={(next) => field.onChange([...next])}
            error={fieldState.error?.message}
            disabled={isPending}
          />
        )}
      />
      <div>
        <Button type="submit" busy={isPending}>
          {t('save')}
        </Button>
      </div>
      {standing?.kind === ROLE_DRAFT_OUTCOME.SAVED ? (
        <p role="status" className="t-caption text-[var(--text-muted)]">
          {t('saved')}
        </p>
      ) : null}
      {shownFailure === null ? null : (
        <ExpiringRefusal
          failure={shownFailure}
          title={t('problemTitle')}
          fallback={t('problemBody')}
          onDismiss={dismissFailure}
        />
      )}
    </form>
  );
}
