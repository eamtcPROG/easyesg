/**
 * The home's wordless drawings, each a file under `public/marketing/` with its own size.
 *
 * **Files, not markup**, as `shared/mascot.tsx` has its poses: the page's HTML stays its words, and a browser keeps a
 * drawing between visits. A drawing that holds words is not here — it is drawn by the band that shows it, so its words
 * come from the catalogue.
 *
 * In `shared/` because five bands draw from it.
 */
export const MARKETING_DRAWING = {
  LEAF_HERO: { src: '/marketing/leaf-hero.svg', width: 340, height: 424 },
  LEAF_NUMBER: { src: '/marketing/leaf-number.svg', width: 274, height: 430 },
  LEAF_ZERO: { src: '/marketing/leaf-zero.svg', width: 282, height: 430 },
  LEAF_GAP: { src: '/marketing/leaf-gap.svg', width: 296, height: 430 },
  LEAF_DESCRIBE: { src: '/marketing/leaf-describe.svg', width: 368, height: 414 },
  LEAF_ANSWER: { src: '/marketing/leaf-answer.svg', width: 368, height: 414 },
  LEAF_CHECK: { src: '/marketing/leaf-check.svg', width: 368, height: 414 },
  LEAF_SEND: { src: '/marketing/leaf-send.svg', width: 368, height: 414 },
  LEAF_SHRUG: { src: '/marketing/leaf-shrug.svg', width: 280, height: 424 },
  LEAF_LAUNCH: { src: '/marketing/leaf-launch.svg', width: 262, height: 414 },
  LEAF_BLOWN: { src: '/marketing/leaf-blown.svg', width: 220, height: 400 },
  ROCKET: { src: '/marketing/rocket.svg', width: 130, height: 160 },
  COMPANY: { src: '/marketing/topic-company.svg', width: 190, height: 207 },
  BASICS: { src: '/marketing/topic-basics.svg', width: 140, height: 155 },
  PRACTICES: { src: '/marketing/topic-practices.svg', width: 140, height: 155 },
  ENERGY: { src: '/marketing/topic-energy.svg', width: 140, height: 155 },
  POLLUTION: { src: '/marketing/topic-pollution.svg', width: 140, height: 155 },
  NATURE: { src: '/marketing/topic-nature.svg', width: 140, height: 155 },
  WATER: { src: '/marketing/topic-water.svg', width: 140, height: 155 },
  MATERIALS: { src: '/marketing/topic-materials.svg', width: 140, height: 155 },
  TEAM: { src: '/marketing/topic-team.svg', width: 140, height: 155 },
  SAFETY: { src: '/marketing/topic-safety.svg', width: 140, height: 155 },
  PAY: { src: '/marketing/topic-pay.svg', width: 140, height: 155 },
  CONDUCT: { src: '/marketing/topic-conduct.svg', width: 140, height: 155 },
} as const;

export type MarketingDrawing = (typeof MARKETING_DRAWING)[keyof typeof MARKETING_DRAWING];
