# `src/shared/` — cross-context primitives

**What both contexts' screens are made of, and imports nothing from `features/`.** Since task 294 that is the console's one
page frame (`design_spec.md` §5.2):

| Part | What it is |
| --- | --- |
| `screen-page.tsx` · `screen-tabs.tsx` · `back-link.tsx` | A page: its title, its one act, its views as addresses, its way back |
| `screen-card.tsx` · `screen-card-body.tsx` · `screen-card-table.tsx` · `form-actions.tsx` · `form-fields.tsx` | A section on a white card, what it holds inset or edge to edge, and a form inside one |
| `index-view.tsx` · `whole-list.tsx` · `filter-bar.tsx` · `row-actions.tsx` · `search-change.ts` | A list, paged or answered whole, its filters and its rows' controls |
| `unbounded-text.tsx` · `email-address.tsx` · `whole-date.ts` | What a table's cell holds, so that the table fits at 1024 px |
| `list-loading.tsx` · `record-loading.tsx` | What stands while either is read |
| `console-link.tsx` | The router's link, as `packages/ui`'s navigation parts take one |

**An editor for versioned configuration belongs here the day both contexts share one.** `design/IMPLEMENTATION_PLAN.md`
Phase 11 asks for generic editors over A-03, A-04, A-05, A-09 and A-17; the first four built are platform's and each has its
own, and A-09 is billing's, which may not import from them (DR-1, D-11).

Nothing here may import from `features/`.
