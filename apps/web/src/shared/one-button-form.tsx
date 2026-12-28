'use client';

import { Button, type ButtonVariant } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { FormEvent, ReactNode } from 'react';
import { usePressedAction } from '@/client/server-answer/use-pressed-action';
import styles from './one-button-form.module.css';

/**
 * One button that sends one thing, and says beneath itself when it could not be sent (task 311).
 *
 * **Still a form over the action**, so a press before the page has hydrated reaches the server, which is why these
 * controls were forms already. Once hydrated the press is this component's: left to the form, an action that gets no
 * answer takes the page down, and the reader with it.
 *
 * **In `src/shared/` because several features draw one** — identity's ways out of a screen, and S-33's *Save for later*.
 */
export function OneButtonForm({
  action,
  variant,
  children,
}: {
  /** A Server Action with its arguments bound, answering nothing. */
  readonly action: () => Promise<void>;
  readonly variant?: ButtonVariant;
  readonly children: ReactNode;
}) {
  const t = useTranslations('identity.unreachable');
  const { pending, unanswered, press } = usePressedAction(action);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    press();
  };

  return (
    <form action={action} onSubmit={submit} className={styles.form}>
      <Button type="submit" variant={variant} busy={pending}>
        {children}
      </Button>
      {unanswered ? (
        <p role="alert" className="t-body-sm">
          {t('body')} {t('action')}
        </p>
      ) : null}
    </form>
  );
}
