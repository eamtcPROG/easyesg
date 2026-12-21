'use client';

import { ListToolbar } from '@easyesg/ui';
import styles from '../../styles/access.module.css';
import { AccessSearch } from './access-search';
import { RoleFilter } from './role-filter';
import { StandingFilter } from './standing-filter';
import { InviteButton } from './invite-button';
import { RemindButton } from './remind-button';

/**
 * *People*'s toolbar (§4.6; task 289), one row as every list's: the search, the two facets, and at the row's end the
 * two buttons that open the reminder's and the invitation's dialogues, the primary last. Two where `ListToolbar`'s slot
 * says one, so they share it — side by side, and one under another at the full width on a phone.
 */
export function AccessToolbar() {
  return (
    <ListToolbar
      search={<AccessSearch />}
      filters={
        <>
          <RoleFilter />
          <StandingFilter />
        </>
      }
      action={
        <div className={styles.toolbarActions}>
          <RemindButton />
          <InviteButton />
        </div>
      }
    />
  );
}
