import type { ReactNode } from 'react';
import { headingIdOf, type MarketingBandId } from './marketing-bands';
import { GROVE, Grove, type GroveKind } from './grove';
import styles from './marketing-room.module.css';

/**
 * A band with a floor: the words at one side, a scene at the other whose figures stand on the floor, and trees behind.
 *
 * In `shared/` because the page opens and ends in one — the hero, and the closing on the highlighter's yellow.
 */
export function MarketingRoom({
  band,
  trees,
  words,
  scene,
}: {
  readonly band: MarketingBandId;
  readonly trees: typeof GROVE.LIGHT | typeof GROVE.SUN;
  readonly words: ReactNode;
  readonly scene: ReactNode;
}) {
  return (
    <section
      id={band}
      aria-labelledby={headingIdOf(band)}
      className={styles.room}
      data-trees={trees satisfies GroveKind}
    >
      <Grove kind={trees} />
      <div className={styles.stage}>
        <div className={styles.words}>{words}</div>
        <div className={styles.scene}>{scene}</div>
      </div>
    </section>
  );
}
