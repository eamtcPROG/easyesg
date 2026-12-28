/**
 * What the browser believes right now about its connection — `true` where there is no browser to ask.
 *
 * **Only an explicit `false` is offline** (task 243). Node has carried a global `navigator` since v21, with no `onLine`,
 * so a `typeof` guard no longer finds the server: `undefined` read as falsy drew S-09's summary offline in the server's
 * HTML while the browser drew it online, and the screen failed to hydrate on every load.
 *
 * **A module of its own since task 311**, for a second reader: the answers' queue, and the poll of a route.
 */
export const browserOnline = (): boolean => typeof navigator === 'undefined' || navigator.onLine !== false;
