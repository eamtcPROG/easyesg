import { BUTTON_VARIANT, Button, keepFocus } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { SET_ACT, type AskedAct } from '../../../tools/editing/set-acts';
import { SET_MESSAGES } from './set-messages';

/**
 * What may be taken back of a set with nothing unsaved (task 295; NFR-85; `architecture.md` §12.5.6's task-295 row (5)):
 * its draft, and the revision in force. **Both where there are both**: a mistake in force is not made to wait for a
 * colleague's draft to be finished or given up, and taking the revision back leaves the draft as it was saved.
 *
 * In `shared/` beside the foot that draws it.
 */
export function WaysBack({
  busy,
  drafted,
  revertsTo,
  onAsk,
}: {
  readonly busy: boolean;
  readonly drafted: boolean;
  readonly revertsTo: number | null;
  readonly onAsk: (act: AskedAct) => void;
}) {
  const t = useTranslations(SET_MESSAGES);
  return (
    <>
      {drafted ? (
        <Button type="button" variant={BUTTON_VARIANT.SUBTLE} disabled={busy} onMouseDown={keepFocus} onClick={() => onAsk(SET_ACT.DISCARD)}>
          {t('acts.discard')}
        </Button>
      ) : null}
      {revertsTo === null ? null : (
        <Button type="button" variant={BUTTON_VARIANT.SECONDARY} disabled={busy} onMouseDown={keepFocus} onClick={() => onAsk(SET_ACT.REVERT)}>
          {t('acts.revert', { revision: revertsTo })}
        </Button>
      )}
    </>
  );
}
