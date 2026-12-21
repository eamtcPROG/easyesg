# Page archetypes

Ten templates (design_spec.md §4.6). Every screen is an instance of one; a screen that fits
none is an escalation to design review, not a licence to invent.

| Archetype | Purpose | Used by |
| --- | --- | --- |
| `Focus` | One task, no navigation | S-01, S-02, S-03, S-04, S-20, S-25 |
| `Index` | Find one among many | S-06, S-11, S-13, S-16, S-21, S-22, S-26 |
| `Record` | View and edit one object's attributes | S-13, S-14, S-15, S-23, S-27, S-28 — `RecordShell`, and its card form `RecordCard` for S-13, S-14 and S-15 (redrawn by task 288, with `RecordAside` beside it and `RecordFields` inside it) |
| `Wizard` | Ordered progression with completion state | S-07, S-09, S-19 |
| `Panel` | Auxiliary context beside a primary task | S-08, S-11, S-12 |
| `Document` | Faithful preview of a rendered artefact | S-10 — `DocumentShell` with `DocumentPages` and `DocumentFrame` (task 43.2): the bar, the pages the document forces, and the api's rendering framed with no script; the document's own layout is the document's |
| `Status` | Current state of a long-lived thing | S-17, S-20, S-24 |
| `Exception queue` | Work a human must resolve | `apps/admin` only, keyboard-first |
| `Dashboard` | Aggregate view | `apps/admin` only — never the tenant home |
| `Content` | Be read | S-29, S-30, S-33 — `ContentShell` with `ContentSection`, `ContentContents`, `ContentPeers` and `ContentWide` (task 74.2); the only archetype with no authenticated instance, and the only one §14.2 lets the framework cache, which is why none of its frame needs the browser |

Two labels in the §4.4 inventory are **compositions, not archetypes** (OQ-7, closed): S-09 is a
Wizard sub-flow and S-18 is a Comparison. A composition inherits the complete state set of its
base archetype and defines none of its own.

**`PageHeading` is not an archetype** — it is the heading, with a record's state beside its title. `RecordCard` and
`RecordShell` render it; an Index renders it itself, since its header is the caller's. **The way back is the `BackBar`
above it** (UX-139) wherever the design review has redrawn a screen; the trail and the arrow the heading itself can draw
are for the screens it has not reached.
