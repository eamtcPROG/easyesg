/**
 * The home's bands by the address each answers to — UX-4's shareable address, one level down: `/#topics` lands on the
 * eleven topics.
 *
 * In `shared/` because two readers must spell each one alike: the band that carries the id, and the header's link to it.
 * A typo between them would not fail anything; the link would go nowhere.
 */
export const MARKETING_BAND = {
  HERO: 'start',
  TRIAL: 'try-a-question',
  STEPS: 'how-it-works',
  TOPICS: 'topics',
  FILES: 'files',
  READERS: 'who-sees-it',
  ANSWERS: 'quick-answers',
  CLOSING: 'one-bill',
} as const;

export type MarketingBandId = (typeof MARKETING_BAND)[keyof typeof MARKETING_BAND];

/** The band's heading, which names the region. */
export const headingIdOf = (band: MarketingBandId): string => `${band}-heading`;
