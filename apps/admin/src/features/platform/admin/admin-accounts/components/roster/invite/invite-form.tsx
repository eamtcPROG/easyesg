import { useMutation } from '@tanstack/react-query';
import {
  ADMIN_ROLE,
  API_OUTCOME,
  type ApiFailure,
  type InviteAdministratorRequest,
} from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, Dialog, useDismissible } from '@easyesg/ui';
import { FormSelect, FormSummary, FormTextField, fieldElementId, useFieldScope } from '@easyesg/ui/forms';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { EMAIL_SHAPE } from '~/realm/tools/email-shape';
import { inviteAdministrator } from '../../../queries/account-actions';
import { ConsoleRolesChoice } from '../shared/console-roles-choice';

/**
 * A-08's invitation form (task 67.4; UC-87) — an address and a realm, and a link goes out for 24
 * hours. **Since task 67.13 a Platform Administrator's invitation names the console roles** the account starts with,
 * one or more; a Billing Operator's names none. **No password, no factor, nothing the inviter could hold**: the invitee sets both on A-20.
 *
 * **In a dialogue over the roster since task 170** (`design_spec.md` §5.2's preamble: *a form that
 * creates a record opens in a dialogue*), and still at `?panel=invite`, so a reload reopens it. Its
 * submit stands in the dialogue's closing row, which stays in view while the body scrolls, and belongs
 * to the form by its `form` attribute — so it is still the form's default button, the one implicit
 * submission from the address field presses.
 *
 * The refusal is one value with a lifecycle, cleared on the next submission — a `useState`, CLAUDE.md's
 * reading, because nothing else moves with it. `notice` is the board's announcement, placed here while
 * the form covers the page.
 */
export function InviteForm({
  notice,
  onSent,
  onCancel,
}: {
  /** What the last action on the roster did, or why it was refused — `AccountNotice`. */
  readonly notice: ReactNode;
  readonly onSent: (email: string) => void;
  readonly onCancel: () => void;
}) {
  const t = useTranslations('platform.accounts.inviteForm');
  const tRealm = useTranslations('realm.chrome.realm');
  const tChrome = useTranslations('chrome.dialog');
  const formId = useId();
  const { control, handleSubmit } = useForm<InviteAdministratorRequest>({
    mode: 'onTouched',
    defaultValues: { consoleRoles: [] },
  });
  // A Platform Administrator's account starts with the roles chosen here (task 67.13); a Billing Operator's with none.
  const realm = useWatch({ control, name: 'role' });
  // The id `FormSummary` derives for the roles, given to the choice so the summary's link lands on its first box.
  const formScope = useFieldScope(control);
  const rolesId = fieldElementId({ scope: formScope, name: 'consoleRoles' });
  const tRoles = useTranslations('platform.accounts.consoleRoles');
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  // A refusal leaves after a while, or when closed (design_spec.md §8.1, 28 Sep 2026); the next attempt's is a new
  // object and shows again.
  const [shownFailure, dismissFailure] = useDismissible(failure);

  const { mutate: invite, isPending } = useMutation({
    mutationFn: inviteAdministrator,
    onSuccess: (outcome) => {
      if (outcome.status === API_OUTCOME.Ok) onSent(outcome.value.email);
      else setFailure(outcome);
    },
  });

  const roles = useMemo(
    () => Object.values(ADMIN_ROLE).map((role) => ({ value: role, label: tRealm(role) })),
    [tRealm],
  );

  const submit = handleSubmit((command) => {
    setFailure(null);
    invite({
      ...command,
      consoleRoles: command.role === ADMIN_ROLE.PLATFORM_ADMINISTRATOR ? command.consoleRoles : [],
    });
  });

  return (
    <Dialog
      open
      onClose={onCancel}
      title={t('title')}
      description={t('lede')}
      closeLabel={tChrome('close')}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onCancel}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} busy={isPending}>
            {t('submit')}
          </Button>
        </>
      }
    >
      {notice}

      {shownFailure === null ? null : (
        <ExpiringRefusal
          failure={shownFailure}
          title={t('problemTitle')}
          fallback={t('problemTitle')}
          onDismiss={dismissFailure}
        />
      )}

      <form
        id={formId}
        method="post"
        onSubmit={(event) => void submit(event)}
        noValidate
        className="flex flex-col gap-[var(--space-4)]"
      >
        <FormSummary control={control} title={t('summaryTitle')} />

        <FormTextField
          control={control}
          name="email"
          label={t('emailLabel')}
          type="email"
          autoComplete="off"
          inputMode="email"
          rules={{
            required: t('emailMissing'),
            pattern: { value: EMAIL_SHAPE, message: t('emailInvalid') },
          }}
        />

        <FormSelect
          control={control}
          name="role"
          label={t('roleLabel')}
          placeholder={t('rolePlaceholder')}
          options={roles}
          rules={{ required: t('roleMissing') }}
        />

        {realm === ADMIN_ROLE.PLATFORM_ADMINISTRATOR ? (
          <Controller
            control={control}
            name="consoleRoles"
            rules={{
              validate: (roles, values) =>
                values.role !== ADMIN_ROLE.PLATFORM_ADMINISTRATOR || roles.length > 0 || tRoles('noneChosen'),
            }}
            render={({ field, fieldState }) => (
              <ConsoleRolesChoice
                id={rolesId}
                value={field.value}
                onChange={(roles) => field.onChange([...roles])}
                error={fieldState.error?.message}
              />
            )}
          />
        ) : null}
      </form>
    </Dialog>
  );
}
