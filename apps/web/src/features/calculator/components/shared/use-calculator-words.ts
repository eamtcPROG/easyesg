'use client';

import { GHG_SCOPE, type GhgScope } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { CALCULATOR_MESSAGES } from './calculator-messages';

/** The shared catalogue's namespace for what the factor set names (`server/messages/messages.ts` says why it is shared). */
const CALCULATOR_WORDS = 'calculatorWords';

/**
 * The words for what the factor set names by key — its sources, their units and the scopes they count toward (task
 * 39.1; OQ-43: a source ships as data, its name with the release).
 *
 * **Literal keys, as the wizard's `unitNames` and `rowNames`**, so a source this file words and the catalogue lacks
 * fails `pnpm typecheck` rather than rendering a blank. **A key it does not word falls back to a neutral name**, never
 * the key itself — a source an operator published ahead of the release that words it is still a line someone can
 * enter, and `natural_gas` on a screen is the internal identifier the root `CLAUDE.md` forbids. Read by the board's
 * parts and the add form alike, which is why it is in `shared/`. **The names are the shared catalogue's since task 266**,
 * the energy worksheet the api writes naming the same sources; the scope's group headings and its short name stay this
 * screen's own.
 */
export function useCalculatorWords() {
  const t = useTranslations(CALCULATOR_MESSAGES);
  const w = useTranslations(CALCULATOR_WORDS);
  const sources: Readonly<Record<string, string>> = {
    natural_gas: w('sources.natural_gas'),
    diesel: w('sources.diesel'),
    heating_oil: w('sources.heating_oil'),
    residual_fuel_oil: w('sources.residual_fuel_oil'),
    lpg: w('sources.lpg'),
    coal: w('sources.coal'),
    wood: w('sources.wood'),
    diesel_road: w('sources.diesel_road'),
    petrol_road: w('sources.petrol_road'),
    lpg_road: w('sources.lpg_road'),
    electricity_grid: w('sources.electricity_grid'),
  };
  const units: Readonly<Record<string, string>> = {
    m3: w('units.m3'),
    l: w('units.l'),
    t: w('units.t'),
    kg: w('units.kg'),
    kWh: w('units.kWh'),
    MWh: w('units.MWh'),
    tCO2e: w('units.tCO2e'),
  };
  const scopes: Readonly<Record<GhgScope, string>> = {
    [GHG_SCOPE.SCOPE_1]: w('scopes.scope_1'),
    [GHG_SCOPE.SCOPE_2_LOCATION_BASED]: w('scopes.scope_2_location_based'),
  };
  const groups: Readonly<Record<GhgScope, string>> = {
    [GHG_SCOPE.SCOPE_1]: t('groups.scope_1'),
    [GHG_SCOPE.SCOPE_2_LOCATION_BASED]: t('groups.scope_2_location_based'),
  };
  const shortScopes: Readonly<Record<GhgScope, string>> = {
    [GHG_SCOPE.SCOPE_1]: t('scopes.scope_1'),
    [GHG_SCOPE.SCOPE_2_LOCATION_BASED]: t('scopes.scope_2_location_based'),
  };
  const unknownSource = w('other_source');
  return {
    sourceName: (key: string): string => sources[key] ?? unknownSource,
    // A unit no catalogue words is shown as its code: a published unit symbol is a reference a reader can cite, which
    // the wizard's `unitNames` decided first (task 91.4) — and a figure with no unit at all is worse.
    unitName: (code: string): string => units[code] ?? code,
    scopeName: (scope: GhgScope): string => scopes[scope],
    /** The scope alone — *Scope 1* — where the line it marks already says what is burned or bought (task 291). */
    scopeShortName: (scope: GhgScope): string => shortScopes[scope],
    groupName: (scope: GhgScope): string => groups[scope],
  };
}
