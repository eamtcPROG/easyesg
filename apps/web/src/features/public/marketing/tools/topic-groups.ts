/**
 * The eleven topics the home names, in the four groups a visitor meets them in: the company itself, then E, S and G.
 *
 * Each topic is keyed by the module it stands for, so its name and its picture are both looked up by one code and the
 * spec can hold the page to the report's eleven. The codes are never shown (NFR-79).
 */
export const TOPIC_GROUP = {
  COMPANY: 'company',
  ENVIRONMENT: 'environment',
  SOCIAL: 'social',
  GOVERNANCE: 'governance',
} as const;

export type TopicGroupKey = (typeof TOPIC_GROUP)[keyof typeof TOPIC_GROUP];

export const TOPIC_GROUPS = [
  { key: TOPIC_GROUP.COMPANY, topics: ['B1', 'B2'] },
  { key: TOPIC_GROUP.ENVIRONMENT, topics: ['B3', 'B4', 'B5', 'B6', 'B7'] },
  { key: TOPIC_GROUP.SOCIAL, topics: ['B8', 'B9', 'B10'] },
  { key: TOPIC_GROUP.GOVERNANCE, topics: ['B11'] },
] as const satisfies readonly { readonly key: TopicGroupKey; readonly topics: readonly string[] }[];

export type TopicGroup = (typeof TOPIC_GROUPS)[number];
export type TopicCode = TopicGroup['topics'][number];
