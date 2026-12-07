/**
 * A monitor's waiting requests bound to the organization the request is bound to (task 245; FR-215 behaviour 3;
 * §12.5.6's task-245 row (2), (10)): each request holding this name's key, addressed to one of the organization's active
 * Organization Administrators, and from a monitor with no open relationship to it already, becomes a pending relationship
 * to it. On the request's own transaction — a rename's; the founding binds inside its own (`OrganizationFoundingStore`).
 *
 * The organization module asks this of a rename because a rename is how an organization comes to bear the name a request
 * waits for; whose request it is, and what it then becomes, is the monitor's — hence a port, not a call into it.
 */
export interface WaitingRequestBinding {
  /** Binds what waits for the name with this key, and answers how many requests it bound. */
  bindTo(input: { readonly nameKey: string }): Promise<number>;
}

export const WAITING_REQUEST_BINDING = Symbol('WAITING_REQUEST_BINDING');
