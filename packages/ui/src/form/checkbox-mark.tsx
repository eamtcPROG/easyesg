import type { ComponentPropsWithRef } from 'react';
import styles from './checkbox-mark.module.css';

/**
 * The tick box itself, as the Checkbox and the Tick-box tiles draw it — a part, not an inventory entry (task 286). It
 * was the Checkbox's alone until the second one was needed.
 *
 * It draws its own focus ring and its own invalid edge, so a renderer owes it a label and nothing else.
 */
export function CheckboxMark(input: Omit<ComponentPropsWithRef<'input'>, 'type' | 'className'>) {
  return <input {...input} type="checkbox" className={styles.mark} />;
}
