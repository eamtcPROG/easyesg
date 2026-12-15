# The help centre's downloads

What S-32's right-hand column offers to save (task 234; `docs/architecture.md` §12.5.6's task-234 row): three
downloads, each a file in every language the build registers. **Two are committed here** — six PDFs, named
`<key>.<locale>.pdf`; **the third, the energy worksheet, is not** (task 266; §12.5.6's task-266 row): the platform
writes it from the factor set the store holds, at seed and on the worker whenever a set is published on A-05.

| Key | What it is | Written from |
| --- | --- | --- |
| `data-checklist` | The data to gather for the Basic Module, section by section, and where each usually is — two pages | `sources/data-checklist.<locale>.html` |
| `vsme-one-page` | What each of the eleven sections asks, the three ways to answer, and the Comprehensive Module in a line — one page | `sources/vsme-one-page.<locale>.html` |
| `energy-worksheet` | A workbook that collects a year's energy month by month and computes its MWh and t CO₂e from the latest factor set | **Not here**: `KeepWorksheetInStep` in `apps/api`, from the latest window of the factor set in the store, in the words of `packages/i18n`'s `platform.content.worksheet` and `core.calculator.words` |

**Provisional until the owner reviews them** (row (6)). Each language is written separately, Romanian first — never
translated by a machine.

## Writing them again

```bash
pnpm dev:up
node tools/write-help-downloads.mjs
```

It prints the two PDFs through the running renderer (`RENDERER_URL`, the dev stack's by default), then writes
`config/seed/help-download.<key>.json` with each file's title, format, pages, digest and size. **Commit the files and the
artefacts together**: the store refuses an artefact whose file has not the digest it names, and a PDF printed again has
new bytes even from the same source.

A factor set published needs nothing here: the worksheet follows it on its own.

## How they reach a reader

`config:seed` stores each file in object storage under `help-downloads/<sha256>` before it publishes the artefacts — and
then writes the worksheet and stores it the same way — and the api serves a file by its key and language at
`GET /content/help/downloads/{key}/file`. The image carries this directory without `sources/`.
