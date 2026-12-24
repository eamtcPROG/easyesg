/** What a frame's own document says of itself before and after it has loaded one. Internal to this file. */
const FRAMED = { LOADED: 'complete', NOTHING_YET: 'about:blank' } as const;

/**
 * The document a frame holds once it has loaded one, or `null` until then (task 43.2, task 291) — read off the frame
 * rather than waited for, because a document that loaded before the reader's code ran has already fired its `load`.
 */
export function framedDocumentOf(frame: HTMLIFrameElement | null): Document | null {
  const held = frame?.contentDocument ?? null;
  return held !== null && held.readyState === FRAMED.LOADED && held.URL !== FRAMED.NOTHING_YET ? held : null;
}
