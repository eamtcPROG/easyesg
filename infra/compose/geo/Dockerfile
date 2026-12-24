# The address search (task 292; architecture.md §12.5.6's task-292 row): Photon over OpenStreetMap's addresses, held and
# run by the platform, so no address a member types leaves it.
#
# The image is the program alone. What it searches is given to it: address files at /sources, from which it builds its
# index at /index the first time and again whenever they change; or an index built elsewhere, placed at /index, which it
# serves as it is. docs/runbooks/address-search-and-map.md says how each is made.
#
# **Both downloads are pinned by digest**, the jar because GitHub lets a release's file be replaced.
FROM eclipse-temurin:21-jre-alpine@sha256:5d7689f47d670aca766b9503a70bccc2d73b4eb9221ae8f714ae958313c4ce70

# The address files are published compressed with zstd.
RUN apk add --no-cache zstd \
 && adduser -D -u 1000 photon \
 && install -d -o photon -g photon /index /sources

ARG PHOTON_VERSION=1.3.0
ARG PHOTON_SHA256=a89707c0045e4807b2a1180e132e68e108d998709f48b6c94b98a6e281f571a5
RUN install -d /opt/photon \
 && wget -q -O /opt/photon/photon.jar "https://github.com/komoot/photon/releases/download/${PHOTON_VERSION}/photon-${PHOTON_VERSION}.jar" \
 && echo "${PHOTON_SHA256}  /opt/photon/photon.jar" | sha256sum -c -

COPY serve.sh /usr/local/bin/serve
RUN chmod 0755 /usr/local/bin/serve

# The search engine inside refuses to run as root, and nothing here needs it.
USER photon
WORKDIR /index
EXPOSE 2322
ENTRYPOINT ["serve"]
