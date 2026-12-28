import type { CSSProperties } from 'react';
import { Drawing } from '../shared/drawing';
import { MARKETING_DRAWING } from '../shared/marketing-drawings';
import styles from './blown-leaves.module.css';

/** Where each leaf came to rest, how large it is and how it lies. */
const LEAVES = [
  { x: 6, y: 14, size: 34, turn: -28 },
  { x: 31, y: 9, size: 24, turn: 64 },
  { x: 44, y: 80, size: 38, turn: 118 },
  { x: 16, y: 84, size: 28, turn: -74 },
  { x: 93, y: 12, size: 40, turn: 36 },
  { x: 96, y: 72, size: 26, turn: -52 },
] as const;

/** Leaves blown in from the page's trees as the band comes into view. Decoration, behind the content. */
export function BlownLeaves() {
  return (
    <div className={styles.air} aria-hidden="true">
      {LEAVES.map((leaf, order) => (
        <span
          key={`${leaf.x}-${leaf.y}`}
          className={styles.place}
          style={
            {
              '--x': `${leaf.x}%`,
              '--y': `${leaf.y}%`,
              '--size': `${leaf.size}px`,
              '--turn': `${leaf.turn}deg`,
              '--order': order,
            } as CSSProperties
          }
        >
          <Drawing drawing={MARKETING_DRAWING.LEAF_BLOWN} className={styles.leaf} />
        </span>
      ))}
    </div>
  );
}
