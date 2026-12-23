'use client';

import type { NaceCodeMatch } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT, Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { clearSuccessor, isSuperseded } from '../../../tools/activity-revision';
import { ENTITY_RECORD_MESSAGES } from '../../shared/entity-messages';

/**
 * Above the entity's activities, while any is of a classifier no longer in force: how many, what to do about them, and
 * one press that takes every new code there is no doubt about (task 297; project owner, 23 Dec 2026). Nothing is drawn
 * where every activity is in force.
 *
 * **It asks and never blocks**: the record saves as it always does while the codes wait, which the message says, and the
 * press changes the form alone — the save is what stores it. With nothing but split codes left there is no press to
 * offer, and each row's own choice is what now.
 */
export function ActivityReview({
  activities,
  onAcceptAction,
}: {
  readonly activities: readonly NaceCodeMatch[];
  readonly onAcceptAction: () => void;
}) {
  const t = useTranslations(`${ENTITY_RECORD_MESSAGES}.identity.earlier`);
  const earlier = activities.filter(isSuperseded);
  if (earlier.length === 0) return null;
  const clear = earlier.filter((activity) => clearSuccessor(activity) !== null).length;

  return (
    <Callout
      intent={CALLOUT_INTENT.WARNING}
      title={t('title', { count: earlier.length })}
      action={
        clear === 0 ? null : (
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onAcceptAction}>
            {t('accept', { count: clear })}
          </Button>
        )
      }
    >
      {t('body')}
    </Callout>
  );
}
