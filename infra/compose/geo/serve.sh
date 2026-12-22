#!/bin/sh
# Builds the index where the address files are new, then serves it (task 292; README.md).
set -eu

SOURCES=/sources
INDEX=/index
BUILT_FROM="$INDEX/built-from.sha256"
# Photon's heap. Half a gigabyte serves Moldova and Romania; building the index of both wants 1500m (README.md).
HEAP="${PHOTON_HEAP:-512m}"
# The names kept, so an address in Russian is found by the Russian name the map holds.
LANGUAGES=ro,ru,en

source_files() {
  find "$SOURCES" -maxdepth 1 -type f \( -name '*.jsonl' -o -name '*.jsonl.zst' \) | sort
}

read_sources() {
  source_files | while read -r file; do
    case "$file" in
      *.zst) zstd -dcq "$file" ;;
      *) cat "$file" ;;
    esac
  done
}

fingerprint() {
  source_files | while read -r file; do sha256sum <"$file"; done | sha256sum
}

build() {
  echo "address search: building the index"
  # The record goes first and comes back last, so an interrupted build is never taken for a finished one.
  rm -rf "$BUILT_FROM" "$INDEX/photon_data"
  read_sources | java "-Xmx$HEAP" -jar /opt/photon/photon.jar import -import-file - -languages "$LANGUAGES" -data-dir "$INDEX"
  printf '%s\n' "$1" >"$BUILT_FROM"
}

# With neither files nor an index there is nothing to serve, and restarting would not bring one: it looks again each
# minute, so what is put in place later is found without anybody starting it.
while [ -z "$(source_files)" ] && [ ! -d "$INDEX/photon_data" ]; do
  echo "address search: no address files in $SOURCES and no index in $INDEX; looking again in a minute"
  sleep 60
done

if [ -n "$(source_files)" ]; then
  current="$(fingerprint)"
  [ "$(cat "$BUILT_FROM" 2>/dev/null || true)" = "$current" ] || build "$current"
fi

exec java "-Xmx$HEAP" -jar /opt/photon/photon.jar serve -listen-ip 0.0.0.0 -data-dir "$INDEX" -default-language ro
