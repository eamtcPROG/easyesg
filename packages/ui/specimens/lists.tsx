import { Files } from 'lucide-react';
import {
  Button,
  BUTTON_VARIANT,
  COLUMN_SIZE,
  DataTable,
  EmptyState,
  ListCard,
  ListCardMessage,
  ListToolbar,
  OverflowMenu,
  Pagination,
  RowActions,
  SearchField,
  Select,
  Skeleton,
  SKELETON_SHAPE,
  STATUS_MEANING,
  StatusChip,
  type PaginationProps,
  type StatusMeaning,
} from '../src/index';
import { Specimen } from './specimen';

interface Row {
  readonly client: string;
  readonly due: string;
  readonly state: string;
  readonly meaning: StatusMeaning;
  readonly action: string | null;
  readonly menu: boolean;
}

const ROWS: readonly Row[] = [
  {
    client: 'Ferma Ialoveni SRL',
    due: 'January 31, 2027',
    state: 'Awaiting an answer',
    meaning: STATUS_MEANING.WAITING,
    action: 'Open',
    menu: true,
  },
  {
    client: 'Grupul Lina SRL — Fabrica de pâine și produse de patiserie',
    due: 'May 31, 2027',
    state: 'Filed',
    meaning: STATUS_MEANING.DONE,
    action: 'See the report',
    menu: false,
  },
  {
    client: 'Lactate Nord SA',
    due: 'May 31, 2027',
    state: 'Overdue',
    meaning: STATUS_MEANING.PROBLEM,
    action: null,
    menu: true,
  },
];

const PAGER: PaginationProps['labels'] = {
  region: 'Pages of clients',
  previous: 'Previous',
  next: 'Next',
  position: ({ from, to, total }) => `${from}–${to} of ${total}`,
  page: (page) => `Page ${page}`,
};

function Toolbar({ id }: { readonly id: string }) {
  return (
    <ListToolbar
      search={
        <form method="get" role="search" aria-label={`Clients, ${id}`}>
          <SearchField label="Search by name" submitLabel="Search" id={`${id}-search`} />
        </form>
      }
      filters={
        <Select
          label="State"
          id={`${id}-state`}
          defaultValue="all"
          options={[
            { value: 'all', label: 'All states' },
            { value: 'filed', label: 'Filed' },
          ]}
        />
      }
      action={<Button>New request</Button>}
    />
  );
}

/** The list card with its rows, loading and emptied (task 286.3), and a list before its first row (291). */
export function ListSpecimens() {
  return (
    <>
      <Specimen name="List card">
        <ListCard
          toolbar={<Toolbar id="ready" />}
          pager={
            <Pagination
              page={1}
              pageSize={25}
              total={60}
              onPageChange={() => undefined}
              sizes={{ options: [25, 50, 100], label: 'Rows per page', onChange: () => undefined }}
              labels={PAGER}
            />
          }
        >
          <DataTable
            caption="Clients and their reports"
            rows={ROWS}
            rowKey={(row) => row.client}
            columns={[
              { key: 'client', header: 'Client', cell: (row) => row.client },
              { key: 'due', header: 'Due', size: COLUMN_SIZE.FIT, cell: (row) => row.due },
              {
                key: 'state',
                header: 'State',
                size: COLUMN_SIZE.FIT,
                cell: (row) => <StatusChip meaning={row.meaning}>{row.state}</StatusChip>,
              },
              {
                key: 'actions',
                header: 'Actions',
                size: COLUMN_SIZE.FIT,
                cell: (row) => (
                  <RowActions
                    menu={
                      row.menu ? (
                        <OverflowMenu
                          label={`More actions for ${row.client}`}
                          items={[{ key: 'end', label: 'End access…', onSelect: () => undefined }]}
                        />
                      ) : null
                    }
                  >
                    {row.action === null ? null : (
                      <Button variant={BUTTON_VARIANT.SECONDARY}>{row.action}</Button>
                    )}
                  </RowActions>
                ),
              },
            ]}
          />
        </ListCard>
      </Specimen>
      <Specimen name="List card, loading">
        <ListCard>
          <ListCardMessage>
            <div className="stack">
              <Skeleton shape={SKELETON_SHAPE.BLOCK} />
              <Skeleton shape={SKELETON_SHAPE.BLOCK} />
            </div>
          </ListCardMessage>
        </ListCard>
      </Specimen>
      <Specimen name="List card, emptied by a filter">
        <ListCard toolbar={<Toolbar id="empty" />}>
          <ListCardMessage>
            <EmptyState title="No client matches" action={<Button variant={BUTTON_VARIANT.SECONDARY}>Clear</Button>}>
              Try a shorter name, or another state.
            </EmptyState>
          </ListCardMessage>
        </ListCard>
      </Specimen>
      <Specimen name="Empty state, before the first">
        <EmptyState icon={<Files />} title="No file has been exported yet" action={null}>
          The files you export appear here, each kept exactly as it was made.
        </EmptyState>
      </Specimen>
    </>
  );
}
