import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { SET_MESSAGES } from './set-messages';

/**
 * That a change's reach is not known, and the way to ask again (task 296; `architecture.md` §12.5.6's task-296 row (4))
 * — a warning and not an error: the change may still be made, by the button beneath that says so.
 *
 * In `shared/` beside the confirmation that draws it.
 */
export function ReachUnknown({ busy, onCountAgain }: { readonly busy: boolean; readonly onCountAgain: () => void }) {
  const t = useTranslations(SET_MESSAGES);
  return (
    <Callout
      intent={CALLOUT_INTENT.WARNING}
      title={t('ask.reach.unknown.title')}
      action={
        <Button type="button" variant={BUTTON_VARIANT.SECONDARY} disabled={busy} onClick={onCountAgain}>
          {t('ask.reach.unknown.again')}
        </Button>
      }
    >
      {t('ask.reach.unknown.body')}
    </Callout>
  );
}
