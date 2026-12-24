# The address search and the map

What S-07 finds a site by and places it on (task 292; `docs/architecture.md` §12.5.6's task-292 row). Both are
OpenStreetMap's data, held and served by the platform, so no address a member types leaves it.

| Here | What it is |
| --- | --- |
| `Dockerfile`, `serve.sh` | The search's image: [Photon](https://github.com/komoot/photon), which builds its index from the address files it is given and serves it |
| `fixture/addresses.jsonl` | A cut of the addresses, which the dev and test stacks search: streets of Bălți, Chișinău, Costești and Iași, and those towns |
| `fixture/map.pmtiles` | A cut of the map, which they draw: the centre of Bălți |
| `cut-fixture.mjs` | Writes `fixture/addresses.jsonl` from the full files |
| `russian-names.mjs` | Writes the api's list of towns and streets whose Russian name is another word, from the full files |

**The full data is never committed.** `docs/runbooks/address-search-and-map.md` says where it comes from, how it is
checked, and how staging is given it.

## Searching everything on this machine

Put the two address files in a directory of their own and give the dev stack that directory, in `infra/compose/.env`:

    ADDRESS_FILES=/path/to/the/address/files
    ADDRESS_HEAP=1500m
    ADDRESS_MEMORY=3g

then recreate the service. The first start builds the index, about 14 minutes; later ones take seconds. Taking the lines
out goes back to the cut, whose index is built again.

    docker compose -f infra/compose/docker-compose.yml up -d addresses

For the whole map, point `MAP_FILE` in `apps/api/.env` at the full file.

## Licence

© OpenStreetMap contributors. The files under `fixture/`, and the names list written from the same data, are derived from
OpenStreetMap and made available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The
map tiles are [Protomaps](https://protomaps.com)' basemap build of the same data. Whatever shows a result or a tile
credits OpenStreetMap beside it.

- `addresses.jsonl`: GraphHopper's Photon dumps of Moldova and Romania, data of 19 Dec 2026.
- `map.pmtiles`: Protomaps' build of 22 Dec 2026, the box 27.915, 47.756 to 27.940, 47.770, zoom 0 to 15.
