# The address search and the map

How S-07's address search and map are given their data on staging, and refreshed (task 292; `architecture.md` §10.5 and
§12.5.6's task-292 row). Both are OpenStreetMap's data, held by the platform. **Neither is needed for a deploy**: until
this is done, the screen says each is unavailable and the fields are filled by hand.

**Who and when.** An operator with a shell on the host. Once, then whenever fresher addresses are wanted; twice a year is
enough. About 20 minutes of a workstation, a minute on the host.

**What it needs.** On the workstation: this repository, Docker, 4 GB of free memory and 3 GB of disk, and
[go-pmtiles](https://github.com/protomaps/go-pmtiles/releases). On the host: 1.3 GB under `DATA_DIR`.

## 1. Fetch the addresses, and check them

GraphHopper publishes them weekly, a file and its checksum per country. Take both countries' files of one date.

```bash
mkdir -p ~/easyesg-geo/sources ~/easyesg-geo/index ~/easyesg-geo/map && cd ~/easyesg-geo/sources
```

```bash
for c in moldova romania; do for f in "" .md5; do curl -fLO "https://download1.graphhopper.com/public/europe/$c/photon-dump-$c-release-261220.jsonl.zst$f"; done; done
```

Each `.md5` must match its file: `md5sum <file>` on Linux, `md5 <file>` on a Mac. Then delete the two `.md5` files.

The files used on 22 Dec 2026, by SHA-256: Moldova `344ff8b5e87578e0639a6fc6b18df1926c5040cb7d23f680edff7ab7ee1c2a0c`,
Romania `fefd2c3c3f4e84b2b9e9c045200ae59c65595cc0596269f4c786ce23c48ac04a`.

## 2. Build the index

From the repository, on the image staging runs. It takes about 14 minutes and 972 MB.

```bash
docker build -t easyesg-addresses:dev infra/compose/geo
```

```bash
docker run --rm -d --init --name addresses-build --memory 3g -e PHOTON_HEAP=1500m -p 2399:2322 -v ~/easyesg-geo/sources:/sources:ro -v ~/easyesg-geo/index:/index easyesg-addresses:dev
```

**It is finished when it answers**, and not before; the second command must name *Strada Independenței*:

```bash
curl -fsS http://localhost:2399/status
```

```bash
curl -fsS -G --data-urlencode 'q=Strada Independenței 12, Bălți' http://localhost:2399/api
```

```bash
docker stop addresses-build
```

On a Mac, `/index` must be a directory Docker can write to as user 1000; if the build stops on a permission error, use a
named volume in its place and copy the index out of it.

## 3. Cut the map

Protomaps publishes a build a day and keeps each about a week, so today's date goes in the address. 311 MB on 22 Dec 2026.

```bash
pmtiles extract https://build.protomaps.com/20261222.pmtiles ~/easyesg-geo/map/map.pmtiles --bbox=26.6,45.44,30.2,48.52
```

```bash
pmtiles verify ~/easyesg-geo/map/map.pmtiles
```

## 4. Put both on the host

The new files go beside the old ones and take their place by a rename, so nothing is ever read half-copied. `HOST` is the
staging host and `/opt/easyesg/staging` its `DATA_DIR`.

```bash
ssh HOST 'mkdir -p /opt/easyesg/staging/geo/index /opt/easyesg/staging/geo/map'
```

```bash
rsync -a --delete ~/easyesg-geo/index/ HOST:/opt/easyesg/staging/geo/index.new/ && rsync -a ~/easyesg-geo/map/map.pmtiles HOST:/opt/easyesg/staging/geo/map/map.pmtiles.new
```

On the host, from the repository. The index must belong to user 1000, which the search runs as:

```bash
cd /opt/easyesg/staging/geo && sudo chown -R 1000:1000 index.new && mv index index.old && mv index.new index && mv map/map.pmtiles.new map/map.pmtiles
```

```bash
docker compose -f infra/compose/docker-compose.staging.yml --env-file infra/compose/.env.staging up -d --force-recreate addresses api
```

## 5. Check it

1. `docker compose … ps addresses` says *healthy* within a minute.
2. Signed in to staging, B1 of a report: *Strada Independenței 12, Bălți* typed in *Find the site's address* lists it,
   and choosing it fills the five fields and shows the map with its pin.
3. *улица Индепенденцей 12, Бельцы* lists the same address.

Then delete `index.old`. **To go back**, `mv index index.new && mv index.old index` and recreate `addresses`; for the map,
put the previous file back and recreate `api`.

## When the list of Russian names goes stale

The towns and streets whose Russian name is another word are a list in the api
(`apps/api/src/modules/core/location/domain/russian-names.ts`), generated from the address files. After fetching newer
ones, generate it again and commit what changed; `infra/compose/geo/russian-names.mjs` says how at its head.
