'use client';

import { MEMBERSHIP_ROLE } from '@easyesg/contracts';
import { Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_FILTER_ANY, type AccessView } from '../../../tools/access';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import { usePeople } from '../../shared/people-context';

/**
 * *Who can change things* — the first of the two facets a reader asks an organization's people by (§4.6).
 *
 * Controlled by the view rather than by local state: the URL is the single source (UX-4), so a browser Back button
 * moves the filter, and there is nothing here to keep in step.
 */
export function RoleFilter() {
  const t = useTranslations(ACCESS_MESSAGES);
  const { view, setView } = usePeople();

  return (
    <Select
      label={t('filters.role')}
      value={view.role}
      onValueChange={(role) => setView({ role: role as AccessView['role'] })}
      options={[
        { value: ACCESS_FILTER_ANY, label: t('filters.anyRole') },
        ...Object.values(MEMBERSHIP_ROLE).map((role) => ({ value: role, label: t(`roles.${role}`) })),
      ]}
    />
  );
}
