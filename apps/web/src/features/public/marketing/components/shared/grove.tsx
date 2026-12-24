import styles from './grove.module.css';

/** The grounds a row of trees is drawn for: its greens are chosen against each. */
export const GROVE = {
  LIGHT: 'light',
  DARK: 'dark',
  SUN: 'sun',
} as const;

export type GroveKind = (typeof GROVE)[keyof typeof GROVE];

const HEIGHT = { [GROVE.LIGHT]: 527, [GROVE.DARK]: 420, [GROVE.SUN]: 527 } as const satisfies Record<GroveKind, number>;

/** A phone's trees stand clear of the text, and each width leaves out the ones it would cut in half. */
const NARROW = {
  [GROVE.LIGHT]: '/marketing/grove-light-small.svg',
  [GROVE.DARK]: '/marketing/grove-dark-medium.svg',
  [GROVE.SUN]: '/marketing/grove-sun-small.svg',
} as const satisfies Record<GroveKind, string>;

/**
 * The trees behind a band, standing on its floor or its foot. Decoration, behind everything and out of the
 * accessibility tree.
 *
 * In `shared/` because three bands have one: the hero, who sees the answers, and the closing. The hero's grows as the
 * page opens, tree by tree, inside its own file; the others rise as they come into view.
 */
export function Grove({ kind }: { readonly kind: GroveKind }) {
  const opens = kind === GROVE.LIGHT;
  const size = { width: 2800, height: HEIGHT[kind] };

  return (
    <div className={styles.grove} data-rises={opens ? undefined : ''} aria-hidden="true">
      <picture>
        <source media="(max-width: 56.25rem)" srcSet={NARROW[kind]} {...size} />
        <source media="(max-width: 81.25rem)" srcSet={`/marketing/grove-${kind}-medium.svg`} {...size} />
        <img alt="" src={`/marketing/grove-${kind}-large.svg`} loading={opens ? undefined : 'lazy'} {...size} />
      </picture>
    </div>
  );
}
