'use client';

import { Button, BUTTON_VARIANT, Dialog, TextField } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * Reopening a locked period, which asks for a reason (UC-58, FR-22). **Said to be permanent before it is done** (UX-71):
 * the reason, the person and the moment stay on the period.
 *
 * **A dialogue holding a field, not the consequence dialogue**: that one takes facts and no content, and a reopening is
 * refused without its reason, so the field is part of the question.
 *
 * **The reason is this file's own**, kept while the dialogue is closed so a refusal does not cost the sentence, and gone
 * with the dialogue once the period is open and no longer has one.
 */
export function ReopenPeriodDialog({
  open,
  busy,
  onConfirmAction,
  onCancelAction,
}: {
  readonly open: boolean;
  readonly busy: boolean;
  readonly onConfirmAction: (reason: string) => void;
  readonly onCancelAction: () => void;
}) {
  const t = useTranslations(`${PERIODS_MESSAGES}.reopen`);
  const tDialog = useTranslations('chrome.dialog');
  const [reason, setReason] = useState('');
  // Whether a reopening has been pressed: until then an empty reason is not yet a mistake.
  const [pressed, setPressed] = useState(false);
  const given = reason.trim();

  return (
    <Dialog
      open={open}
      onClose={onCancelAction}
      title={t('title')}
      description={t('body')}
      closeLabel={tDialog('close')}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onCancelAction}>
            {t('cancel')}
          </Button>
          <Button
            type="button"
            busy={busy}
            onClick={() => {
              setPressed(true);
              if (given !== '') onConfirmAction(given);
            }}
          >
            {t('confirm')}
          </Button>
        </>
      }
    >
      <TextField
        label={t('reasonLabel')}
        help={t('reasonHelp')}
        error={pressed && given === '' ? t('reasonRequired') : undefined}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
    </Dialog>
  );
}
