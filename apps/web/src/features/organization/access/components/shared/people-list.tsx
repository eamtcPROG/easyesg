import type { ReactNode } from 'react';
import styles from '../styles/access.module.css';
import { PersonDisc } from './person-disc';
import { PersonLine } from './person-line';

/**
 * The people on the other side of a grant who can use it today, each under the organization they belong to — a firm's
 * page and a monitoring organization's draw them alike (task 289). Nobody yet is `none`, in words.
 *
 * In `shared/` for those two pages.
 */
export function PeopleList({
  people,
  organization,
  none,
}: {
  readonly people: readonly { readonly displayName: string }[];
  readonly organization: string;
  readonly none: ReactNode;
}) {
  if (people.length === 0) return <p className={styles.note}>{none}</p>;

  return (
    <ul className={styles.rows}>
      {people.map((person, index) => (
        // The api names no one by an identifier here, and two colleagues may share a name.
        <li key={`${person.displayName}-${index}`} className={styles.row}>
          <PersonLine
            disc={<PersonDisc name={person.displayName} />}
            name={person.displayName}
            detail={organization}
          />
        </li>
      ))}
    </ul>
  );
}
