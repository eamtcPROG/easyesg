import { getTranslations } from 'next-intl/server';
import { MARKETING_DRAWING } from '../shared/marketing-drawings';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import colours from '../shared/scene.module.css';
import { HeroBills } from './hero-bills';
import { HeroReport } from './hero-report';
import styles from './hero-scene.module.css';

/**
 * The hero's picture: three bills at one side, the finished report at the other, and the leaf between them with a hand
 * on each. The bills' totals are marked and fly into the report, which is the product in one movement.
 *
 * **One image with one description**: its figures are drawn text, in the reader's language, and are not read out one by
 * one. The leaf is a file, whose own arm and eyes move inside it.
 */
export async function HeroScene() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.hero`);

  return (
    <svg className={colours.scene} viewBox="0 0 760 720" role="img" aria-label={t('scene')}>
      <g className={colours.shade} opacity=".13">
        <path d="M60 112H318V610L300 656H40L60 610z" />
        <path d="M488 88H762V610L744 654H470L488 610z" />
      </g>
      <HeroBills />
      <HeroReport />
      <ellipse className={`${colours.shade} ${styles.shadow}`} cx="386" cy="677" rx="66" ry="7" opacity=".3" />
      <image
        className={styles.land}
        href={MARKETING_DRAWING.LEAF_HERO.src}
        x="259.3"
        y="320.2"
        width="292.4"
        height="364.6"
      />
    </svg>
  );
}
