'use client';

import { useTranslations } from 'next-intl';
import { FIELD_MESSAGES } from '../shared/step-messages';
import { Declaration } from './declaration';

/**
 * UX-15's declaration: *"not available, with reason"*, on every field (UC-31, FR-32, D-4; task 36.5).
 *
 * **A first-class action rather than an alternative discovered after failing to answer**, which is
 * what UX-15 requires in those words — so it is the anatomy's own required slot, filled here for
 * every field of every module rather than per screen. §6.2 draws it as `[Mark not available ▾]`
 * beneath the value.
 *
 * **It stands on UX-15 and D-4, which bind every field of every module**, and is built once for all
 * eleven because every one needs it — task 36.13's own argument applied to the half that can be
 * built. UC-30's **section** exclusion is a different act with different storage (FR-31's rationale
 * is section-scoped and has no column; `architecture.md` §12.5.6 names its owner), and this is not
 * it — which is also why **UC-22's alternate flow is not the warrant here** (spec review, 8 Sep
 * 2026): that flow names UC-30 in its own words, so it describes the deferred half rather than this
 * one.
 *
 * **At rest it is a line of quiet text at the foot's end** (task 290): always there, never louder than the question. A
 * field already declared draws its way back beside the reason instead, which is the field's own (`field/step-field.tsx`).
 * How it opens and what it asks is `declaration.tsx`'s, since a site declares one of its fields the same way (task 292).
 */
export function NotAvailableDeclaration({ onDeclare }: { readonly onDeclare: (reason: string) => void }) {
  const t = useTranslations(`${FIELD_MESSAGES}.notAvailable`);
  return <Declaration words={t('declare')} onConfirm={onDeclare} />;
}
