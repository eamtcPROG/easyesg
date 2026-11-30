import type { AdoptionMetrics, RuleFiring } from './adoption-metrics.model';

/** A filter's member and its name in the reader's language. */
export interface WordedOption {
  readonly key: string;
  readonly label: string;
}

/** A-06's read as the operator meets it: each option named, each rule named (task 69). */
export interface WordedAdoptionMetrics extends Omit<AdoptionMetrics, 'options' | 'ruleFirings'> {
  readonly options: {
    readonly plans: readonly WordedOption[];
    readonly locales: readonly WordedOption[];
    readonly legalForms: readonly WordedOption[];
  };
  /** The segment asked for, named — each `null` where it was not narrowed. */
  readonly segmentLabels: { readonly plan: string | null; readonly locale: string | null; readonly legalForm: string | null };
  readonly ruleFirings: readonly (RuleFiring & { readonly name: string })[];
}
