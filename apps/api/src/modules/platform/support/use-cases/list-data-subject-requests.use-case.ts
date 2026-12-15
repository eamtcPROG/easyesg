import type { DataSubjectRequestPage, DataSubjectRequestStore } from '../interfaces/data-subject-request-store.interface';

/**
 * A-22's second view (task 196; `architecture.md` §12.5.6's task-196 row (1)): every record kept, newest first, a
 * replaced one beside the one that corrects it.
 */
export class ListDataSubjectRequests {
  constructor(private readonly store: Pick<DataSubjectRequestStore, 'page'>) {}

  execute(query: { readonly skip: number; readonly take: number }): Promise<DataSubjectRequestPage> {
    return this.store.page(query);
  }
}
