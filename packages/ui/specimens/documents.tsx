import { Info } from 'lucide-react';
import { DocumentPages, type DocumentPageGroup } from '../src/index';
import { Specimen } from './specimen';

const GROUPS: readonly DocumentPageGroup[] = [
  { id: 'front', pages: [{ id: 'cover', label: 'Cover', icon: <Info /> }] },
  {
    id: 'basic',
    caption: 'Basic Module',
    apart: true,
    pages: [
      { id: 'b1', label: 'Basis for preparation', reference: 'B1' },
      { id: 'b7', label: 'Resources, circularity and waste management', reference: 'B7' },
    ],
  },
  {
    id: 'back',
    apart: true,
    pages: [
      {
        id: 'omissions',
        label: 'Omissions and findings',
        icon: <Info />,
        count: { number: 2, name: 'Omissions and findings: 2 omissions' },
      },
    ],
  },
];

/** A document's pages in their groups, one of them on screen and one with things to read (task 291). */
export function DocumentSpecimens() {
  return (
    <Specimen name="Document pages">
      <DocumentPages label="Pages of the report" document="#" frame="document" groups={GROUPS} current="b1" />
    </Specimen>
  );
}
