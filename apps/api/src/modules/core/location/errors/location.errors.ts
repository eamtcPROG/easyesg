import { DomainError } from '@api/app/filters/domain.error';
import { ProblemType, type ProblemTypeSlug } from '@api/app/filters/problem-types';

/**
 * The address search could not be asked (task 292; `architecture.md` §12.5.6's task-292 row (8)): this environment has
 * none, or it did not answer in time. **Nothing the member entered is touched**, and every field it would have filled is
 * filled by hand, so the way out is to go on without it.
 */
export class AddressSearchUnavailableError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.AddressSearchUnavailable;
  readonly status = 503;

  constructor(override readonly cause: unknown) {
    super('core.location.search_unavailable');
  }
}

/** This environment holds no map, or one it cannot read (task 292; row (8)) — the coordinates are typed instead. */
export class MapUnavailableError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.MapUnavailable;
  readonly status = 503;

  constructor() {
    super('core.location.map_unavailable');
  }
}
