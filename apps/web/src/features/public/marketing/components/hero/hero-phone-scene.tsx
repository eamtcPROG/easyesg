import { getTranslations } from 'next-intl/server';
import { MARKETING_DRAWING } from '../shared/marketing-drawings';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import colours from '../shared/scene.module.css';
import { HeroPhoneBill } from './hero-phone-bill';
import { HeroPhoneReport } from './hero-phone-report';
import styles from './hero-scene.module.css';

/**
 * The hero's picture on a phone: one bill, one report and the leaf in front, a hand on the page it filled.
 *
 * **Drawn apart from `HeroScene`, not scaled from it**: that one at a phone's width sets the report's figures at 13 px
 * and has three bills and the leaf in each other's way. A unit here is a pixel on a 390 px phone, so a size written is
 * the size read. The picture's foot stands as far below the room's floor line as `HeroScene`'s does.
 */
export async function HeroPhoneScene() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.hero`);

  return (
    <svg className={colours.scene} viewBox="0 0 370 376" role="img" aria-label={t('phoneScene')}>
      <g className={colours.shade} opacity=".13">
        <path d="M20 78H182V322L172 344H8L20 322z" />
        <path d="M197 67H379V322L368 340H186L197 322z" />
      </g>
      <HeroPhoneBill />
      <HeroPhoneReport />
      <ellipse className={`${colours.shade} ${styles.shadow}`} cx="128" cy="352" rx="42" ry="5" opacity=".3" />
      <image
        className={styles.land}
        href={MARKETING_DRAWING.LEAF_HERO.src}
        x="54.2"
        y="137"
        width="179.2"
        height="223.4"
      />
    </svg>
  );
}
