'use client';

import { Button, BUTTON_VARIANT, TextField } from '@easyesg/ui';
import { ANSWER_MAX_LENGTH, answerIsTooLong } from '@easyesg/validation';
import { Ban } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { FIELD_MESSAGES } from '../shared/step-messages';
import styles from '../styles/step.module.css';

const DECLARING = { CLOSED: 'closed', DRAFTING: 'drafting' } as const;

type Declaring = { readonly kind: typeof DECLARING.CLOSED } | { readonly kind: typeof DECLARING.DRAFTING; readonly reason: string };

/**
 * A gap declared with its reason (UX-15; UC-31, FR-32, D-4): the quiet line at a foot's end, and the reason it opens
 * into (task 36.5). Drawn by a field for itself (`not-available.tsx`) and, since task 292, by a site's card for one of
 * its five (`../site/site-declaration.tsx`), which asks *which* first — `children`, and `ready` once it is answered.
 *
 * **A discriminated union rather than two `useState`s** (the root rule's first remedy): closed and drafting cannot both
 * hold, so the impossible pair is made unrepresentable instead of every reader having to know not to write it.
 */
export function Declaration({
  words,
  ready = true,
  children,
  onConfirm,
  onClose,
}: {
  /** What the line at rest says it declares. */
  readonly words: string;
  /** Whether what `children` asks is answered. */
  readonly ready?: boolean;
  readonly children?: ReactNode;
  readonly onConfirm: (reason: string) => void;
  readonly onClose?: () => void;
}) {
  const t = useTranslations(`${FIELD_MESSAGES}.notAvailable`);
  const [state, setState] = useState<Declaring>({ kind: DECLARING.CLOSED });

  if (state.kind === DECLARING.CLOSED) {
    return (
      <button
        type="button"
        className={styles.declare}
        onClick={() => setState({ kind: DECLARING.DRAFTING, reason: '' })}
      >
        <Ban aria-hidden="true" />
        {words}
      </button>
    );
  }

  const { reason } = state;
  // The reason a confirmation would send is the trimmed one, and it is held to the template's bound (task 259), which
  // the write would refuse it past.
  const tooLong = answerIsTooLong(reason.trim());
  const close = () => {
    setState({ kind: DECLARING.CLOSED });
    onClose?.();
  };
  return (
    <div className={styles.declaration}>
      {children}
      <TextField
        label={t('reason')}
        // §7.4's own promise, said where the reason is typed: *"the stated reason is carried into
        // both export formats"*. **Not UX-30** (spec review, 8 Sep 2026) — that rule sits in §6.5
        // beneath UX-29 and governs the *section* rationale, which is task 36.13's.
        help={t('reasonHelp')}
        error={tooLong ? t('tooLong', { maximum: ANSWER_MAX_LENGTH }) : undefined}
        value={reason}
        onChange={(event) => setState({ kind: DECLARING.DRAFTING, reason: event.currentTarget.value })}
      />
      <div className={styles.declarationActions}>
        {/* **Disabled on an empty reason rather than refusing one afterwards.** FR-32's whole point
            is that the gap is *explained*; a blank reason would be a gap wearing the word. The
            store's `CHECK` refuses it too, and a refusal a reporter meets after typing is worse
            than an action that was never offered. */}
        <Button
          type="button"
          onClick={() => {
            onConfirm(reason.trim());
            close();
          }}
          disabled={!ready || reason.trim() === '' || tooLong}
        >
          {t('confirm')}
        </Button>
        <Button variant={BUTTON_VARIANT.SUBTLE} type="button" onClick={close}>
          {t('cancel')}
        </Button>
      </div>
    </div>
  );
}
