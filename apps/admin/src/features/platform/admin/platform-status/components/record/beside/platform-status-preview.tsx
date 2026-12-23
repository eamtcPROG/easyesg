import { useId } from 'react';
import { useWatch, type Control } from 'react-hook-form';
import { useFormatter, useNow, useTranslations } from 'use-intl';
import { SCREEN_CARD_HEADING, ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import type { PlatformStatusFields } from '../../../tools/platform-status-fields';
import { platformStatusPreviewOf } from '../../../tools/platform-status-preview';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';

/**
 * A-24's preview (task 294; `design_spec.md` §5.2 A-24) — S-32's *Platform status* card as the form stands, in Romanian:
 * the state with its colour beside the word (UX-102), when it was published, the maintenance announced and the message,
 * in the order the help centre draws them. **The words are the help centre's**, held equal to its catalogue by
 * `tools/platform-status-words.spec.ts`.
 *
 * **It watches every field, being the one part that shows them all**, and is not announced: it follows typing, and a
 * live region would talk over it.
 */
export function PlatformStatusPreview({ control }: { readonly control: Control<PlatformStatusFields> }) {
  const t = useTranslations(`${PLATFORM_STATUS_MESSAGES}.preview`);
  const format = useFormatter();
  const now = useNow();
  const titleId = useId();
  // The form gives every field its value on opening, so what is watched is whole.
  const fields = useWatch({ control }) as PlatformStatusFields;
  const { state, message, maintenance } = platformStatusPreviewOf({ fields, now });
  const window =
    maintenance === null
      ? null
      : t('maintenance', {
          phase: maintenance.phase,
          end: format.dateTime(maintenance.endsAt, 'supportClock'),
          window: format.dateTimeRange(maintenance.startsAt, maintenance.endsAt, 'statusWindow'),
        });

  return (
    <ScreenCard id={titleId} title={t('title')} heading={SCREEN_CARD_HEADING.MINOR} description={t('description')}>
      <ScreenCardBody>
        <figure className="m-0 flex flex-col gap-[var(--space-4)] rounded-[var(--radius-2)] bg-[var(--surface-sunken)] p-[var(--space-6)]">
          {state === null ? (
            <p className="t-body text-[var(--text-body)]">{t('none')}</p>
          ) : (
            <div className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-2)] border border-[var(--border-default)] bg-[var(--surface-default)] px-[var(--space-6)] py-[var(--space-5)]">
              <p className="[font:400_11px/16px_var(--font-mono)] tracking-[0.1em] text-[var(--text-muted)] uppercase">
                {t('card')}
              </p>
              <p className="t-body flex items-start gap-[var(--space-3)]">
                <span
                  aria-hidden="true"
                  data-state={state}
                  className="mt-[8px] size-[8px] shrink-0 rounded-[var(--radius-pill)] bg-[var(--state-ok)] data-[state=degraded]:bg-[var(--state-attention)] data-[state=outage]:bg-[var(--state-error)]"
                />
                {t('state', { state })}
              </p>
              <p className="t-caption text-[var(--text-muted)]">
                {window === null ? t('published') : `${t('published')} ${window}`}
              </p>
              {message === null ? null : (
                <p className="t-caption [overflow-wrap:anywhere] text-[var(--text-body)]">{message}</p>
              )}
            </div>
          )}
          <figcaption className="t-caption text-[var(--text-muted)]">{t('note')}</figcaption>
        </figure>
      </ScreenCardBody>
    </ScreenCard>
  );
}
