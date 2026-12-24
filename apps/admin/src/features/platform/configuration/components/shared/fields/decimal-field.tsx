import { TextField } from '@easyesg/ui';
import { useState, type ReactNode } from 'react';
import { isUnreadNumber, type NumberFault } from '../../../tools/editing/typed-decimal';
import { useNumberFault } from './use-number-fault';

/**
 * A number typed in place in one of A-05's tables (task 295) — end-aligned in equal-width figures, so a column of them
 * is read down its last digit. **A text that is no number says so as the field is left**; a field left empty waits for a
 * publication to ask for it, a draft being allowed to be half written.
 *
 * In `shared/` because a factor, a threshold and a verification rule's bounds are all typed in it.
 */
export function DecimalField({
  id,
  label,
  value,
  fault,
  asked,
  trailing,
  onChange,
}: {
  readonly id: string;
  /** The number's whole name, heard: the row and the column say it to the eye. */
  readonly label: string;
  readonly value: string;
  readonly fault: NumberFault | null;
  /** Whether what is missing is being pointed out. */
  readonly asked: boolean;
  readonly trailing?: ReactNode;
  readonly onChange: (value: string) => void;
}) {
  // One already unread when the field is drawn was left so before its row was closed.
  const [left, setLeft] = useState(() => fault !== null && isUnreadNumber(fault));
  const word = useNumberFault();
  const said = fault !== null && (asked || (left && isUnreadNumber(fault)));

  return (
    <div className="[--field-align:end] [--field-font:var(--font-mono)]">
      <TextField
        id={id}
        label={label}
        labelHidden
        inputMode="decimal"
        autoComplete="off"
        value={value}
        trailing={trailing}
        error={said ? word({ fault, text: value }) : undefined}
        onBlur={() => setLeft(true)}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </div>
  );
}
