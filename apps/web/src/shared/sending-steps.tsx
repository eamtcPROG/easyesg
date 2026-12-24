import type { LucideIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import styles from './sending-steps.module.css';

/** One thing that happens once a request is sent — an icon and a sentence. */
export interface SendingStep {
  readonly key: string;
  readonly icon: LucideIcon;
  readonly text: ReactNode;
}

/**
 * *What happens when you send it* (task 293; `design_spec.md` S-41, S-45): what a request to a company sets off, said
 * before it is sent, one step to a line with its icon. The icons are decoration; each sentence says its step whole.
 *
 * **In `shared/`** because the advisor's request and the monitor's both draw it.
 */
export function SendingSteps({ title, steps }: { readonly title: ReactNode; readonly steps: readonly SendingStep[] }) {
  const titleId = useId();
  return (
    <section className={styles.steps} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      <ul className={styles.list}>
        {steps.map(({ key, icon: Icon, text }) => (
          <li key={key} className={styles.step}>
            <span className={styles.disc} aria-hidden="true">
              <Icon className={styles.icon} />
            </span>
            <span className={styles.text}>{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
