import { Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ACCESS_ROW_KIND, type AccessRow } from '../../../tools/access';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import { usePeople } from '../../shared/people-context';
import { PersonDisc } from '../../shared/person-disc';
import { PersonLine } from '../../shared/person-line';
import styles from '../../styles/access.module.css';

/**
 * S-16's person column — UX-137's *"S-16's member list"*, which is the third of the three surfaces
 * task 140 names.
 *
 * **Two lines for a member, one for an invitation, and the difference is a fact rather than a
 * layout choice.** A member has an account, so there is a person to name and an address that says
 * *which* account they are; an invitation has only an address, because nobody holds it yet. Drawing
 * the address in a name's slot for an invitation would make *"no account exists"* and *"an account
 * whose name is unset"* render identically, and those are the two states an administrator most
 * needs to tell apart on this screen. **Since task 289 what stands beside them says it again**: a member's initials on a
 * filled disc, an invitation's envelope in a dashed one.
 *
 * **The address never leaves the cell**, and that is the rule this column shares with the account
 * menu's identity block. Every action on the row speaks in addresses — the confirmation dialogue's
 * `object`, *"the invitation has been resent to …"*, the role-change announcement — so a cell that
 * showed a name alone would leave the reader unable to match the row to the sentence about it. Two
 * people sharing a display name is the case that makes it necessary rather than merely tidy.
 *
 * **Suppressed where the name IS the address**, exactly as `AccountMenu` suppresses it: an account
 * with no name derives the address as its display name, and stating one string on two lines reads
 * as a rendering fault rather than as two facts.
 *
 * **The reader's own row says *you***, so an administrator does not go looking for which of them they are before
 * changing a role or taking an access away.
 */
export function PersonCell({ row }: { readonly row: AccessRow }) {
  const t = useTranslations(ACCESS_MESSAGES);
  const { selfAccountId } = usePeople();

  return (
    <span className={styles.leadCell}>
      {row.kind === ACCESS_ROW_KIND.INVITATION ? (
        <PersonLine
          disc={
            <span aria-hidden="true" className={`${styles.disc} ${styles.discOpen}`}>
              <Mail className={styles.discIcon} />
            </span>
          }
          name={row.email}
        />
      ) : (
        <PersonLine
          disc={<PersonDisc name={row.displayName} />}
          name={row.displayName}
          mark={row.accountId === selfAccountId ? t('you') : undefined}
          detail={row.displayName === row.email ? undefined : row.email}
        />
      )}
    </span>
  );
}
