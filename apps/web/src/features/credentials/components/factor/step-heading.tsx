'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import styles from '../styles/credentials.module.css';

/**
 * A step's own heading, which **takes focus when its step appears** (UX-113's *focus managed explicitly on step change*;
 * task 289). The button that led here — *Turn on*, *Continue*, *Turn on two-step verification* — leaves the screen with
 * the step it belonged to, and focus would fall to the page's top. On the heading, a screen reader hears where the reader
 * is and the next Tab is the step's first control.
 *
 * On the heading rather than the first field, because each step says something before it asks: what the password is for,
 * how to use the code, that the codes are shown once.
 */
export function StepHeading({ children }: { readonly children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <h3 ref={heading} tabIndex={-1} className={styles.stepHeading}>
      {children}
    </h3>
  );
}
