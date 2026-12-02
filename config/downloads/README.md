# The help centre's downloads

What S-32's right-hand column offers to save (task 234; `docs/architecture.md` §12.5.6's task-234 row): three
downloads, each a file in every language the build registers — nine files, named `<key>.<locale>.<extension>`.

| Key | What it is | Written from |
| --- | --- | --- |
| `data-checklist` | The data to gather for the Basic Module, section by section, and where each usually is — two pages | `sources/data-checklist.<locale>.html` |
| `vsme-one-page` | What each of the eleven sections asks, the three ways to answer, and the Comprehensive Module in a line — one page | `sources/vsme-one-page.<locale>.html` |
| `energy-worksheet` | A workbook that collects a year's energy month by month and computes its MWh and t CO₂e from the latest factor set | `config/seed/emission-factor-set.md.json`, the calculator's words, `sources/downloads.json` |

**Provisional until the owner reviews them** (row (6)). Each language is written separately, Romanian first — never
translated by a machine.

## Writing them again

```bash
pnpm dev:up
node tools/write-help-downloads.mjs
```

It prints the two PDFs through the running renderer (`RENDERER_URL`, the dev stack's by default) and writes the
worksheet itself, then writes `config/seed/help-download.<key>.json` with each file's title, format, pages, digest and
size. **Commit the files and the artefacts together**: the store refuses an artefact whose file has not the digest it
names, and a PDF printed again has new bytes even from the same source.

**When a factor set is published**, write them again: `help-downloads.artefact.spec.ts` holds the worksheet's factors
equal to the latest window of the committed set, and fails until the worksheet is written from it.

## How they reach a reader

`config:seed` stores each file in object storage under `help-downloads/<sha256>` before it publishes the artefacts, and
the api serves a file by its key and language at `GET /content/help/downloads/{key}/file`. The image carries this
directory without `sources/`.
