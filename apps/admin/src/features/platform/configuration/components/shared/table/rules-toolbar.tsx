import { BUTTON_VARIANT, Button, SegmentedControl, TextField, type SegmentedOption } from '@easyesg/ui';
import { Plus, Search } from 'lucide-react';

/**
 * What stands over each of A-05's tables (task 295): a word to find a row by, which rows to show with how many each is,
 * and the act that adds one.
 *
 * **The rows answer as the word is typed**, being all on the page: it is no search of the server's, so it has no button
 * and no address (`rules-search.ts` says why).
 *
 * In `shared/` because all three families' toolbars are this one, with their own filters and act.
 */
export function RulesToolbar<T extends string>({
  search,
  show,
  add,
}: {
  readonly search: { readonly label: string; readonly value: string; readonly onChange: (value: string) => void };
  readonly show: {
    readonly label: string;
    readonly value: T;
    readonly options: readonly SegmentedOption<T>[];
    readonly onChange: (value: T) => void;
  };
  /** Left out where nothing may be added: a published revision being read. */
  readonly add?: { readonly label: string; readonly onAdd: () => void };
}) {
  return (
    <div className="flex flex-wrap items-center gap-[var(--space-5)]">
      <div className="w-full sm:w-[260px]">
        <TextField
          type="search"
          label={search.label}
          labelHidden
          placeholder={search.label}
          autoComplete="off"
          icon={<Search />}
          value={search.value}
          onChange={(event) => search.onChange(event.currentTarget.value)}
        />
      </div>
      <SegmentedControl label={show.label} options={show.options} value={show.value} onValueChange={show.onChange} />
      {add === undefined ? null : (
        <div className="ms-auto">
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={add.onAdd}>
            <Plus aria-hidden="true" />
            {add.label}
          </Button>
        </div>
      )}
    </div>
  );
}
