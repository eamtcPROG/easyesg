import { framedDocumentOf } from '@easyesg/ui';
import { useEffect, useState } from 'react';
import { PREVIEW_FRAME } from '../../tools/preview';

/**
 * The document the preview's frame holds, once it has loaded — null until then (task 291). **Read from the frame by its
 * name**, because the frame is the page list's sibling in the Document archetype and neither renders the other; it is
 * same-origin and its sandbox keeps that, so what it holds can be read though nothing in it runs.
 *
 * A document that loaded before this mounted is found by looking rather than by waiting for a `load` that has already
 * been, as `DocumentFrame` finds it.
 */
export function useFramedDocument(): Document | null {
  const [framed, setFramed] = useState<Document | null>(null);

  useEffect(() => {
    const frame = document.getElementsByName(PREVIEW_FRAME).item(0);
    if (!(frame instanceof HTMLIFrameElement)) return undefined;
    const read = () => {
      const held = framedDocumentOf(frame);
      if (held !== null) setFramed(held);
    };
    read();
    frame.addEventListener('load', read);
    return () => frame.removeEventListener('load', read);
  }, []);

  return framed;
}
