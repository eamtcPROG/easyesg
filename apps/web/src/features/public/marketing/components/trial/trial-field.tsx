import { useId } from 'react';
import styles from './trial-field.module.css';

/**
 * One question at display size: its words, its box, and the unit joined to the box where it has one.
 *
 * **Not the inventory's Number-with-unit**, which is a form's field at 40px with help and refusals beneath: this belongs
 * to no form, saves nothing and refuses nothing. Without `onChange` the box shows an answer rather than taking one.
 */
export function TrialField({
  label,
  value,
  unit,
  onChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly unit?: string;
  readonly onChange?: (text: string) => void;
}) {
  const id = useId();
  const unitId = `${id}-unit`;

  return (
    <div>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.box}>
        <input
          id={id}
          className={styles.input}
          value={value}
          readOnly={onChange === undefined}
          inputMode={onChange === undefined ? undefined : 'numeric'}
          autoComplete="off"
          aria-describedby={unit === undefined ? undefined : unitId}
          onChange={(event) => onChange?.(event.target.value)}
        />
        {unit === undefined ? null : (
          <span id={unitId} className={styles.unit}>
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}
