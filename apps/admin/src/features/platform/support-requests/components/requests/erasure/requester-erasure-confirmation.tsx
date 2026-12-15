import type { RequesterErasurePreview } from '@easyesg/contracts';
import { ConsequenceDialogue } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'use-intl';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';

/**
 * UX-70 before the erasure (task 197), over the dialogue that showed the plan: the request named, the categories it
 * takes, that nothing brings them back — there is no compensating act to state (UX-71) — and that the changes the person
 * made stay in the history. An erasure with nothing to take says so, since it still writes the record.
 */
export function RequesterErasureConfirmation({
  preview,
  open,
  busy,
  onConfirm,
  onCancel,
}: {
  readonly preview: RequesterErasurePreview;
  readonly open: boolean;
  readonly busy: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}) {
  const t = useTranslations(`${DATA_REQUESTS_MESSAGES}.erasure`);
  const tRecords = useTranslations(DATA_REQUESTS_MESSAGES);
  const format = useFormatter();
  const categories = format.list(
    preview.erases.map((category) => tRecords(`categories.${category}`)),
    'enumeration',
  );
  const consequence = (): string => {
    if (preview.erases.length === 0) return t('confirm.consequenceNothing');
    return preview.hasAccount ? t('confirm.consequence', { categories }) : t('confirm.consequenceAddress', { categories });
  };

  return (
    <ConsequenceDialogue
      open={open}
      title={t('confirm.title')}
      object={t('confirm.object', { reference: preview.reference })}
      consequence={consequence()}
      retained={preview.hasAccount ? t('confirm.retained') : undefined}
      confirmLabel={t('confirm.submit')}
      cancelLabel={t('cancel')}
      busy={busy}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
