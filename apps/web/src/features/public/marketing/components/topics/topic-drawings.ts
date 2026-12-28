import type { TopicCode } from '../../tools/topic-groups';
import { MARKETING_DRAWING, type MarketingDrawing } from '../shared/marketing-drawings';

/** The picture each topic is known by. */
export const TOPIC_DRAWING: Readonly<Record<TopicCode, MarketingDrawing>> = {
  B1: MARKETING_DRAWING.BASICS,
  B2: MARKETING_DRAWING.PRACTICES,
  B3: MARKETING_DRAWING.ENERGY,
  B4: MARKETING_DRAWING.POLLUTION,
  B5: MARKETING_DRAWING.NATURE,
  B6: MARKETING_DRAWING.WATER,
  B7: MARKETING_DRAWING.MATERIALS,
  B8: MARKETING_DRAWING.TEAM,
  B9: MARKETING_DRAWING.SAFETY,
  B10: MARKETING_DRAWING.PAY,
  B11: MARKETING_DRAWING.CONDUCT,
};
