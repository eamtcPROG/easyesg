'use client';

import type { Organization } from '@easyesg/contracts';
import { RecordAside } from '@easyesg/ui';
import { ProfileHistory } from './profile-history';
import { ProfilePrints } from './profile-prints';

/**
 * S-15's side column (`design_spec.md` S-15; task 288's one card) — what a report prints, which is not on this screen,
 * and who changed the profile last.
 */
export function ProfileAside({ organization }: { readonly organization: Organization }) {
  return (
    <RecordAside>
      <ProfilePrints />
      <ProfileHistory lastChange={organization.lastChange} name={organization.name} />
    </RecordAside>
  );
}
