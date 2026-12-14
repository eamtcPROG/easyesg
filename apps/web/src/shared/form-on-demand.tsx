'use client';

import { BUTTON_VARIANT, Button, CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { PART_STANDING, type OnDemandPart } from '@/client/on-demand/on-demand-part';
import { useOnDemandPart } from '@/client/on-demand/use-on-demand-part';

/**
 * A form fetched when it is opened (task 276.1; `architecture.md` §12.5.6's task-276 row (1)), and what stands in its
 * place: that it is loading, or that it could not be loaded — in NFR-79's three parts, with another try, and naming the
 * reload, which is the remedy where the page is older than the release it asks.
 *
 * **`part` is the caller's, declared beside it**, because the `import()` inside it is what cuts the bundle;
 * `whereUnavailable` is the caller's other way on, drawn beneath the notice — leaving the form, signing out.
 *
 * In `shared/` because two features open a form this way: B3's computed figure and the re-authentication dialogue.
 */
export function FormOnDemand<T>({
  part,
  whereUnavailable = null,
  children,
}: {
  readonly part: OnDemandPart<T>;
  readonly whereUnavailable?: ReactNode;
  readonly children: (form: T) => ReactNode;
}) {
  const t = useTranslations('forms.onDemand');
  const state = useOnDemandPart({ part, wanted: true });

  if (state.standing === PART_STANDING.HELD) return children(state.part);
  if (state.standing === PART_STANDING.FAILED) {
    return (
      <>
        <Callout
          intent={CALLOUT_INTENT.ERROR}
          title={t('unavailable.title')}
          action={
            <Button type="button" variant={BUTTON_VARIANT.SECONDARY} busy={state.retrying} onClick={part.ask}>
              {t('unavailable.action')}
            </Button>
          }
        >
          {t('unavailable.body')}
        </Callout>
        {whereUnavailable}
      </>
    );
  }
  return (
    <p role="status" className="t-body">
      {t('loading')}
    </p>
  );
}
