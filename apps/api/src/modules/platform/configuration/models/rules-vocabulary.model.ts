import type { Locale } from '@easyesg/i18n';
import type { DisclosureKind } from '@api/contracts/taxonomy-registry.port';

/** A thing the release names: its key as a rule stores it, and the name an operator reads. */
export interface NamedKey {
  readonly key: string;
  readonly name: string;
}

/** An answer a choice offers, or a part a figure is broken down into. */
export interface NamedMember extends NamedKey {
  /** The same member as a threshold names it — with the list it comes from; `key` alone is how a validation rule does. */
  readonly qualified: string;
}

/** A list of answers several questions share — a choice's, or a breakdown's parts. */
export interface MemberList {
  readonly key: string;
  readonly members: readonly NamedMember[];
}

/** A question a rule may name (task 295): a disclosure, a value a figure is computed from, or a field of the entity's record. */
export interface RuleQuestion extends NamedKey {
  /** The module it is asked in — the group its rules are listed under. */
  readonly module: string | null;
  /** What it is answered with; null for a value that is no disclosure, which a rule may require and nothing more. */
  readonly kind: DisclosureKind | null;
  /** Answered once per row of a list the organization adds to — a site, a subsidiary. */
  readonly rows: boolean;
  /** The answers it offers, where the standard states them; null otherwise. */
  readonly choices: string | null;
  /** The parts it is broken down into, where the standard states and names them; null otherwise. */
  readonly breakdown: string | null;
  /** Answered from the economic classification, whose sections a threshold may name. */
  readonly bySection: boolean;
}

/** A section of the economic classification a sector rule names — `key` as a threshold stores it. */
export interface SectorSection extends NamedKey {
  /** The classification's own letter. */
  readonly code: string;
}

/** A finding's message a rule may name, in the operator's language, each value it quotes shown as a gap. */
export interface RuleMessage {
  readonly key: string;
  readonly happened: string;
  readonly consequence: string;
  readonly action: string;
  /** The values it quotes, so it is offered only to a check that fills them. */
  readonly quotes: readonly string[];
  readonly locales: readonly Locale[];
}

/** Everything A-05's three tables name, so the console holds no copy of the standard and no key reaches a reader. */
export interface RulesVocabulary {
  readonly modules: readonly NamedKey[];
  readonly questions: readonly RuleQuestion[];
  readonly memberLists: readonly MemberList[];
  readonly sections: readonly SectorSection[];
  readonly sources: readonly NamedKey[];
  readonly units: readonly NamedKey[];
  readonly messages: readonly RuleMessage[];
}
