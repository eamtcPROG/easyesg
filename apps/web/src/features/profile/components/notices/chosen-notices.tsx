'use client';

import type { CategoryPreferences, NotificationPreferences } from '@easyesg/contracts';
import { FormCheckbox } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import { categoryLine } from '../../tools/category-lines';
import { switchIndex, type ProfileFields } from '../../tools/profile-fields';
import { PROFILE_MESSAGES } from '../shared/profile-messages';
import { NoticeMark } from './notice-mark';
import { NoticeRow } from './notice-row';
import { NoticeTable } from './notice-table';

/**
 * The notices a reader may switch off (UC-168, FR-163; task 289): a box per category and channel, bound to the switch at
 * that pair's index — the order `toFields` built them in, the read's own.
 *
 * **Each box is named by its row and its column together**, *Reminders — By email*: the grid says both to a reader who
 * sees it, and a box announced as *By email* five times over would be none of them.
 */
export function ChosenNotices({
  control,
  preferences,
  categories,
}: {
  readonly control: Control<ProfileFields>;
  readonly preferences: NotificationPreferences;
  readonly categories: readonly CategoryPreferences[];
}) {
  const t = useTranslations(`${PROFILE_MESSAGES}.notifications`);

  return (
    <NoticeTable caption={t('chosen.caption')} column={t('chosen.column')}>
      {categories.map((category) => {
        const name = category.categoryName ?? t('unnamed');
        const line = categoryLine(category.categoryKey);
        return (
          <NoticeRow
            key={category.categoryKey}
            name={name}
            line={line === null ? undefined : t(`about.${line}`)}
            cell={(channel) =>
              category.channels.some((offered) => offered.channel === channel) ? (
                <FormCheckbox
                  control={control}
                  name={`switches.${switchIndex({ preferences, categoryKey: category.categoryKey, channel })}.enabled`}
                  label={t('switch', { category: name, channel: t(`channel.${channel}`) })}
                  labelHidden
                />
              ) : (
                <NoticeMark sent={false} />
              )
            }
          />
        );
      })}
    </NoticeTable>
  );
}
