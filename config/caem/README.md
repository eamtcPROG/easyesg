# `config/caem/` — Moldova's classifier of economic activities, Rev. 2.1

The two workbooks the National Bureau of Statistics published with **CAEM Rev. 2.1**, kept as received (task 297;
`docs/architecture.md` §12.5.6's task-297 row). They are the source of two seeded artefacts, and no image reads them:
`.dockerignore` keeps this folder out.

| File | SHA-256 | Size | What it holds |
| --- | --- | --- | --- |
| `CAEM-Rev-2.1.xlsx` | `14e17f6182369a12df4f3e342b727de1fbf9c59878fa9fba9bb9442126583b18` | 71 237 B | The classifier: 1 047 codes, each with its Romanian and Russian name |
| `Tabele-corespondenta.xlsx` | `163385792b9042097edd236c1fd8f0b1ff673fa349395de1dd7a9abac71352b7` | 66 112 B | What each CAEM Rev. 2 code became, and the reverse |

**Where they are from.** `statistica.gov.md`, downloaded 23 Dec 2026 with the project owner's yes: the classifier from
the archive `2_CAEM_Rev_2_1.zip`, the correspondence as `Tabele_corespondenta.xlsx`. The classifier was approved by the
Bureau's Order 78 of 26 August 2026, is **in force from 1 January 2027**, and replaces CAEM Rev. 2. Its codes are
NACE Rev. 2.1's.

**What is read from them.** `node tools/extract-caem-classifier.mjs` (after `pnpm build`, for `@easyesg/xlsx-patch`)
writes `config/seed/nace-code.md.2.1.json` and `config/seed/nace-correspondence.md.2_2.1.json`. English comes from
EFRAG's own NACE classification, since the Bureau publishes none. A correction the Bureau publishes is a new workbook
here, a new checksum above and a new run, never an edit to either artefact.

**The correspondence's forward sheet is the one read**, Rev. 2 to Rev. 2.1. It equals the EU's published table for NACE
but for one row that names no code (`*` → `46.89`), which the extractor leaves out by name. The reverse sheet disagrees
with the forward one in 20 places and is not read.
