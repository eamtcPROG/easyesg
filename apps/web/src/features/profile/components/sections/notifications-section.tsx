'use client';

import type { NotificationPreferences } from '@easyesg/contracts';
import { RecordSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import { ACCOUNT_PREFERENCES_SECTION } from '@/lib/routes';
import type { ProfileFields } from '../../tools/profile-fields';
import { AlwaysSent } from '../notices/always-sent';
import { ChosenNotices } from '../notices/chosen-notices';
import { PROFILE_MESSAGES } from '../shared/profile-messages';

/**
 * What reaches the person, and where (task 52.3; UC-168, FR-163, BR-NOT-2, UX-65) — every category they can receive,
 * each on the channels it travels on, the read 52.1 built.
 *
 * **Two grids since task 289**: the ones the reader decides come first, because they are what a reader comes here to
 * change, and the ones nobody may switch off follow with the reason. Until then the read's own order mixed the two.
 */
export function NotificationsSection({
  control,
  preferences,
}: {
  readonly control: Control<ProfileFields>;
  readonly preferences: NotificationPreferences;
}) {
  const t = useTranslations(PROFILE_MESSAGES);
  const chosen = preferences.categories.filter((category) => !category.mandatory);
  const always = preferences.categories.filter((category) => category.mandatory);

  return (
    <RecordSection
      id={ACCOUNT_PREFERENCES_SECTION}
      heading={t('notifications.heading')}
      description={t('notifications.lede')}
    >
      {chosen.length === 0 ? null : (
        <ChosenNotices control={control} preferences={preferences} categories={chosen} />
      )}
      {always.length === 0 ? null : <AlwaysSent categories={always} />}
    </RecordSection>
  );
}
