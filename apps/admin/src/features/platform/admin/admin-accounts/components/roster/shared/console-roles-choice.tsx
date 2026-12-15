import type { ConsoleRole } from '@easyesg/contracts';
import { Checkbox, Fieldset } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { CONSOLE_ROLE_LABEL, CONSOLE_ROLES } from '../../../tools/console-role-labels';

/**
 * The console roles to hold, as a checklist (task 67.13; FR-80 behaviour 10) — read by the invitation form and by the
 * record's role editor, which ask the same question of the same five roles. Each role says what it opens, so a choice
 * is made from what the person will be able to do rather than from a name.
 *
 * **`id` lands on the first role's box**, so a form summary's link to this choice has an element to reach and to focus:
 * a checklist has no single control, and the first box is where the choice begins. A form that binds the choice passes
 * the id its `FormSummary` derives for the field (`fieldElementId`); without one each box keeps its own generated id.
 */
export function ConsoleRolesChoice({
  id,
  value,
  onChange,
  error,
  disabled = false,
}: {
  /** The anchor a form summary links to, given to the first role's box. */
  readonly id?: string;
  readonly value: readonly ConsoleRole[];
  readonly onChange: (next: readonly ConsoleRole[]) => void;
  /** Why the choice cannot be sent — no role for a Platform Administrator. */
  readonly error?: string;
  readonly disabled?: boolean;
}) {
  const t = useTranslations('platform.accounts.consoleRoles');

  return (
    <Fieldset legend={t('legend')}>
      {CONSOLE_ROLES.map((role, index) => (
        <Checkbox
          key={role}
          id={index === 0 ? id : undefined}
          name="consoleRoles"
          value={role}
          checked={value.includes(role)}
          disabled={disabled}
          label={t(`roles.${CONSOLE_ROLE_LABEL[role]}.name`)}
          help={t(`roles.${CONSOLE_ROLE_LABEL[role]}.opens`)}
          onChange={(event) =>
            onChange(
              event.currentTarget.checked
                ? CONSOLE_ROLES.filter((candidate) => candidate === role || value.includes(candidate))
                : value.filter((candidate) => candidate !== role),
            )
          }
        />
      ))}
      {error === undefined ? null : (
        <p role="alert" className="t-caption text-[var(--state-error)]">
          {error}
        </p>
      )}
    </Fieldset>
  );
}
