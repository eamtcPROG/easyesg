import { phoneCountries } from '@easyesg/ui';
import { getLocale, getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { readOrganizationProfile } from '@/server/data/organization-profile';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { HistoryScope } from '@/features/history/components/provider/history-scope';
import { OrganizationProfileForm } from '../form/organization-profile-form';
import { ProfileHeading } from '../heading/profile-heading';
import { ProfileNotPermitted } from '../states/profile-not-permitted';
import { ProfileUnreachable } from '../states/profile-unreachable';
import styles from '../styles/organization-profile.module.css';

/**
 * S-15's one region: the read and which of §8.1's arms applies (UC-50; cut out of the route by task 134's
 * parent-close review). **The screen never computes the caller's role** —
 * `OrganizationController` carries `@RequiresRole(ORGANIZATION_ADMINISTRATOR)` at class level, so an
 * editor or a viewer is refused and this renders the permission state from that refusal. Country keys are
 * resolved to words here, where the catalogue object can be indexed — see
 * `VocabularyOption`'s docblock for why a translator call cannot take these values.
 */
export async function ProfileSection() {
  const [read, messages, locale] = await Promise.all([readOrganizationProfile(), getMessages(), getLocale()]);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    body = <ProfileNotPermitted />;
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = <ProfileUnreachable />;
  } else {
    const countryLabels: Readonly<Record<string, string>> = messages.vocabulary.countries;
    const countries = read.countries.map((country) => ({
      value: country.countryCode,
      label: countryLabels[country.countryCode] ?? country.countryCode,
    }));
    // S-12's way in is in the side column (task 84) — the Organization Administrator's, as this screen is.
    body = (
      <HistoryScope>
        {/* The calling codes are named here, once: `phoneCountries` says why the browser must not name them again. */}
        <OrganizationProfileForm
          organization={read.organization}
          countries={countries}
          phoneCountries={phoneCountries(locale)}
        />
      </HistoryScope>
    );
  }

  return (
    <div className={styles.screen} data-sunken-ground>
      {read.status === TENANT_READ.READY ? null : <ProfileHeading />}
      {body}
    </div>
  );
}
