'use client';

import { Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_FILTER_ANY, ACCESS_STANDING, type AccessView } from '../../../tools/access';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import { usePeople } from '../../shared/people-context';

/** *Who has not accepted yet* — the second facet, `role-filter.tsx`'s arrangement. */
export function StandingFilter() {
  const t = useTranslations(ACCESS_MESSAGES);
  const { view, setView } = usePeople();

  return (
    <Select
      label={t('filters.standing')}
      value={view.standing}
      onValueChange={(standing) => setView({ standing: standing as AccessView['standing'] })}
      options={[
        { value: ACCESS_FILTER_ANY, label: t('filters.anyStanding') },
        ...Object.values(ACCESS_STANDING).map((standing) => ({ value: standing, label: t(`standings.${standing}`) })),
      ]}
    />
  );
}
