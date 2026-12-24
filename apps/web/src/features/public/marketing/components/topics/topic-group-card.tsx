import { getTranslations } from 'next-intl/server';
import { TOPIC_GROUP, type TopicGroup } from '../../tools/topic-groups';
import { Drawing } from '../shared/drawing';
import { MARKETING_DRAWING } from '../shared/marketing-drawings';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import { TOPIC_DRAWING } from './topic-drawings';
import { TopicSlot } from './topic-slot';
import styles from './topic-group-card.module.css';

/** The letter each chapter stands for; the company's own shelf has a building instead. */
const LETTER = {
  [TOPIC_GROUP.COMPANY]: undefined,
  [TOPIC_GROUP.ENVIRONMENT]: 'E',
  [TOPIC_GROUP.SOCIAL]: 'S',
  [TOPIC_GROUP.GOVERNANCE]: 'G',
} as const;

/**
 * One shelf: the group's own sign standing first, then a picture and a name for each of its topics, all on one floor.
 * The shelf's ground, and how much of the row it takes, are read from its key.
 */
export async function TopicGroupCard({ group }: { readonly group: TopicGroup }) {
  const t = await getTranslations(`${MARKETING_MESSAGES}.topics`);
  const letter = LETTER[group.key];

  return (
    <div className={styles.shelf} data-group={group.key}>
      <div className={styles.sign}>
        <TopicSlot
          order={0}
          caption={<h3 className={styles.name}>{t(`groups.${group.key}`)}</h3>}
        >
          {letter === undefined ? (
            <Drawing drawing={MARKETING_DRAWING.COMPANY} className={styles.building} />
          ) : (
            <span className={styles.letter} aria-hidden="true">
              {letter}
            </span>
          )}
        </TopicSlot>
      </div>
      <ul className={styles.topics}>
        {group.topics.map((code, index) => (
          <li key={code}>
            <TopicSlot order={index + 1} caption={<p className={styles.topic}>{t(`names.${code}`)}</p>}>
              <Drawing drawing={TOPIC_DRAWING[code]} className={styles.picture} />
            </TopicSlot>
          </li>
        ))}
      </ul>
    </div>
  );
}
