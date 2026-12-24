import { useEffect, useRef, useState } from 'react';
import { PREVIEW_PAGE } from '../../tools/preview';
import { READING_LINE, pageInView } from '../../tools/page-in-view';

/** The observer's box: a line one hundredth of the frame high, at the reading line. */
const LINE_MARGIN = `-${READING_LINE * 100}% 0px -${(1 - READING_LINE) * 100 - 1}% 0px`;

const atEnd = ({ documentElement: { scrollTop, clientHeight, scrollHeight } }: Document): boolean =>
  scrollTop + clientHeight >= scrollHeight - 1;

/**
 * The page the frame shows, followed as the document is scrolled and as its pages are opened from the list (task 291).
 *
 * **An observer of this window's, watching the frame's pages** — not a scroll listener in the frame: the sandbox lets
 * nothing run there, and some browsers hold a listener added from outside to the same rule. The observer runs here and
 * only looks in, so the document stays as unscripted as the sandbox says.
 *
 * Where a browser has no observer the page last opened from the list is the one marked, which is still true when it is
 * drawn.
 */
export function useCurrentPage(framed: Document | null): { readonly current: string; readonly open: (id: string) => void } {
  const [current, setCurrent] = useState<string>(PREVIEW_PAGE.COVER);
  const opened = useRef<string | null>(null);

  useEffect(() => {
    if (framed === null || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (records) => {
        const crossing = records.find((record) => record.isIntersecting)?.target.id;
        if (crossing === undefined) return;
        const page = opened.current === null ? null : framed.getElementById(opened.current);
        setCurrent(
          pageInView({
            crossing,
            opened: page === null ? null : { id: page.id, top: page.getBoundingClientRect().top },
            frameHeight: framed.documentElement.clientHeight,
            atEnd: atEnd(framed),
          }),
        );
      },
      { root: framed, rootMargin: LINE_MARGIN },
    );
    for (const page of framed.querySelectorAll('section[id]')) observer.observe(page);
    return () => observer.disconnect();
  }, [framed]);

  const open = (id: string) => {
    opened.current = id;
    setCurrent(id);
  };

  return { current, open };
}
