import type { DocumentPageGroup } from '@easyesg/ui';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREVIEW_FRAME } from '../../tools/preview';
import ro from '@/messages/ro.json';
import { PreviewPages } from './preview-pages';

/**
 * S-10's page list over a loaded document (task 291). The document is a real one, built here and handed to the frame,
 * because what is under test is what the list reads out of it.
 */
const GROUPS: readonly DocumentPageGroup[] = [
  {
    id: 'front',
    pages: [
      { id: 'cover', label: 'Coperta' },
      { id: 'omissions', label: 'Omisiuni și constatări' },
    ],
  },
  { id: 'basic', caption: 'Modulul de bază', pages: [{ id: 'B3', label: 'Energie și emisii', reference: 'B3' }] },
];

/** The document the api renders, as far as the list reads it. */
function loadedDocument(omissions: string): Document {
  const held = document.implementation.createHTMLDocument('Raport');
  held.body.innerHTML = `<section id="cover"></section><section id="omissions" ${omissions}></section><section id="B3"></section>`;
  Object.defineProperty(held, 'readyState', { value: 'complete' });
  Object.defineProperty(held, 'URL', { value: 'http://localhost/api/v1/reports/r1/preview?locale=ro' });
  return held;
}

let cross: (id: string) => void;

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private readonly watched: Element[] = [];
      constructor(callback: IntersectionObserverCallback) {
        cross = (id) =>
          act(() => {
            const target = this.watched.find((page) => page.id === id);
            if (target !== undefined) callback([{ isIntersecting: true, target } as unknown as IntersectionObserverEntry], this as never);
          });
      }
      observe(page: Element) {
        this.watched.push(page);
      }
      disconnect() {
        this.watched.length = 0;
      }
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

function open(omissions: string) {
  const held = loadedDocument(omissions);
  const frame = document.createElement('iframe');
  frame.name = PREVIEW_FRAME;
  Object.defineProperty(frame, 'contentDocument', { value: held });
  document.body.append(frame);
  render(
    <NextIntlClientProvider locale="ro" messages={ro}>
      <PreviewPages document="/doc" groups={GROUPS} />
    </NextIntlClientProvider>,
  );
  return within(screen.getByRole('navigation', { name: 'Paginile documentului' }));
}

afterEach(() => document.querySelectorAll('iframe').forEach((frame) => frame.remove()));

describe('PreviewPages', () => {
  it('says how much the omissions page holds, in the link’s name and as one number', () => {
    const pages = open('data-omitted="1" data-unresolved="2"');
    const link = pages.getByRole('link', {
      name: 'Omisiuni și constatări: o omisiune, 2 constatări nerezolvate',
    });
    expect(within(link).getByText('3')).toBeInTheDocument();
  });

  it('counts the omissions alone where no check has run', () => {
    const pages = open('data-omitted="4"');
    expect(pages.getByRole('link', { name: 'Omisiuni și constatări: 4 omisiuni' })).toBeInTheDocument();
  });

  it('draws no count where the document states nothing omitted and nothing unresolved', () => {
    const pages = open('data-omitted="0" data-unresolved="0"');
    expect(pages.getByRole('link', { name: 'Omisiuni și constatări' })).not.toHaveTextContent('0');
  });

  it('marks the cover first, then the page the document is scrolled to, then the one opened from the list', () => {
    const pages = open('data-omitted="0"');
    const marked = () => pages.getAllByRole('link').filter((link) => link.hasAttribute('aria-current')).map((link) => link.textContent);
    expect(marked()).toEqual(['Coperta']);
    cross('B3');
    expect(marked()).toEqual(['B3Energie și emisii']);
    fireEvent.click(pages.getByRole('link', { name: 'Coperta' }));
    expect(marked()).toEqual(['Coperta']);
  });
});
