import type { ComponentPropsWithRef } from 'react';
import styles from './radio-mark.module.css';

/**
 * The radio itself, as the Radio group and the Choice cards draw it — a part, not an inventory entry (task 286). It was
 * the Radio group's alone until the second one was needed, and since task 287 S-04's joined list draws it too, from the app.
 *
 * Its focus is drawn by the card around it, which is what a reader sees as the thing in focus, so whoever renders one
 * owes that ring.
 */
export function RadioMark(input: Omit<ComponentPropsWithRef<'input'>, 'type' | 'className'>) {
  return <input {...input} type="radio" className={styles.mark} />;
}
