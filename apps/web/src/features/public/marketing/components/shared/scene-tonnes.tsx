import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { MARKETING_MESSAGES } from './marketing-messages';

/**
 * An amount of emissions as a picture prints it, *37.2 t CO₂e*, its 2 set as a subscript: the report's face carries no
 * subscript figure of its own.
 *
 * In `shared/` because the hero's report and the PDF page both print it.
 */
export async function SceneTonnes({ value, size }: { readonly value: number; readonly size: number }) {
  const t = await getTranslations(`${MARKETING_MESSAGES}.figures`);
  const drop = size / 4;

  return t.rich('tonnes', {
    value,
    sub: (chunks: ReactNode) => (
      <tspan fontSize={size * 0.66} dy={drop}>
        {chunks}
      </tspan>
    ),
    rest: (chunks: ReactNode) => <tspan dy={-drop}>{chunks}</tspan>,
  });
}
