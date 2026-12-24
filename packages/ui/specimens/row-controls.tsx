import { LogIn, RotateCcw, X } from 'lucide-react';
import {
  Button,
  BUTTON_VARIANT,
  COLUMN_ALIGN,
  COLUMN_SIZE,
  DataTable,
  ListCard,
  ListToolbar,
  OverflowMenu,
  RowControl,
  Select,
} from '../src/index';
import { Specimen } from './specimen';

const ACT = { ENTER: 'enter', WITHDRAW: 'withdraw', ASK_AGAIN: 'ask_again' } as const;

interface Row {
  readonly client: string;
  readonly energy: string;
  readonly act: (typeof ACT)[keyof typeof ACT];
}

const ROWS: readonly Row[] = [
  { client: 'Moara Veche SRL', energy: '1,204.50', act: ACT.ENTER },
  { client: 'Ferma Ialoveni SRL', energy: '88.10', act: ACT.WITHDRAW },
  { client: 'Lactate Nord SA', energy: '12.00', act: ACT.ASK_AGAIN },
];

function Control({ client, act }: Row) {
  switch (act) {
    case ACT.ENTER:
      return (
        <RowControl
          menu={
            <OverflowMenu
              label={`More for ${client}`}
              items={[{ key: 'end', label: 'End engagement…', onSelect: () => undefined }]}
            />
          }
        >
          <Button variant={BUTTON_VARIANT.SECONDARY}>
            <LogIn aria-hidden="true" />
            Enter
          </Button>
        </RowControl>
      );
    case ACT.WITHDRAW:
      return (
        <RowControl>
          <Button variant={BUTTON_VARIANT.SECONDARY}>
            <X aria-hidden="true" />
            Withdraw request
          </Button>
        </RowControl>
      );
    case ACT.ASK_AGAIN:
      return (
        <RowControl>
          <Button variant={BUTTON_VARIANT.SECONDARY} disabled>
            <RotateCcw aria-hidden="true" />
            Ask again
          </Button>
        </RowControl>
      );
  }
}

/**
 * A list whose rows carry one control each, a menu joined to it where a row has one; a column whose heading wraps over a
 * short figure; and a filter wider than its neighbours' measure (task 293).
 */
export function RowControlSpecimens() {
  return (
    <Specimen name="List card, one control to a row">
      <ListCard
        toolbar={
          <ListToolbar
            filters={
              <div className="wide-filter">
                <Select
                  label="Figures from"
                  id="row-controls-from"
                  defaultValue="any"
                  options={[{ value: 'any', label: 'Drafts and filed reports' }]}
                />
              </div>
            }
          />
        }
      >
        <DataTable
          caption="Clients and what each row offers"
          rows={ROWS}
          rowKey={(row) => row.client}
          columns={[
            { key: 'client', header: 'Client', cell: (row) => row.client },
            {
              key: 'energy',
              header: 'Total energy consumption from renewable and non-renewable sources (MWh)',
              size: COLUMN_SIZE.WRAP,
              align: COLUMN_ALIGN.END,
              cell: (row) => row.energy,
            },
            { key: 'actions', header: 'Actions', size: COLUMN_SIZE.FIT, cell: (row) => <Control {...row} /> },
          ]}
        />
      </ListCard>
    </Specimen>
  );
}
