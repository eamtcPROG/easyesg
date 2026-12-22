import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { DocumentPages } from './document-pages';

/** The pages a document forces, each a link into the frame that shows it (§4.6; task 43.2). */
describe('DocumentPages', () => {
  const GROUPS = [
    {
      id: 'front',
      pages: [
        { id: 'cover', label: 'Cover' },
        { id: 'omissions', label: 'Omissions', count: { number: 3, name: 'Omissions: 1 omitted, 2 unresolved' } },
      ],
    },
    { id: 'basic', caption: 'Basic Module', pages: [{ id: 'B3', label: 'Energy and emissions', reference: 'B3' }] },
  ];

  it('names the list and opens each page in the frame by its anchor', () => {
    render(<DocumentPages label="Pages of the document" document="/doc?locale=en" frame="report-document" groups={GROUPS} />);
    const nav = screen.getByRole('navigation', { name: 'Pages of the document' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => [link.getAttribute('href'), link.getAttribute('target')])).toEqual([
      ['/doc?locale=en#cover', 'report-document'],
      ['/doc?locale=en#omissions', 'report-document'],
      ['/doc?locale=en#B3', 'report-document'],
    ]);
  });

  it('shows a module’s reference beside its name without making it part of the link’s name', () => {
    render(<DocumentPages label="Pages" document="/doc" frame="f" groups={GROUPS} />);
    expect(screen.getByRole('link', { name: 'Energy and emissions' })).toBeInTheDocument();
    expect(screen.getByText('B3')).toHaveAttribute('aria-hidden', 'true');
  });

  it('names each captioned group’s list by its caption, and leaves the others plain', () => {
    render(<DocumentPages label="Pages" document="/doc" frame="f" groups={GROUPS} />);
    const lists = screen.getAllByRole('list');
    expect(lists).toHaveLength(2);
    expect(within(screen.getByRole('list', { name: 'Basic Module' })).getAllByRole('link')).toHaveLength(1);
    expect(lists[0]).not.toHaveAttribute('aria-labelledby');
  });

  it('marks the page the frame shows and no other', () => {
    render(<DocumentPages label="Pages" document="/doc" frame="f" groups={GROUPS} current="B3" />);
    const marked = screen.getAllByRole('link').filter((link) => link.hasAttribute('aria-current'));
    expect(marked.map((link) => [link.textContent, link.getAttribute('aria-current')])).toEqual([
      ['B3Energy and emissions', 'location'],
    ]);
  });

  it('draws a page’s count and says it in the link’s name', () => {
    render(<DocumentPages label="Pages" document="/doc" frame="f" groups={GROUPS} />);
    const link = screen.getByRole('link', { name: 'Omissions: 1 omitted, 2 unresolved' });
    expect(within(link).getByText('3')).toBeInTheDocument();
  });

  it('says which page a reader opened', () => {
    const onOpen = vi.fn();
    render(<DocumentPages label="Pages" document="/doc" frame="f" groups={GROUPS} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('link', { name: 'Cover' }));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('cover');
  });
});
