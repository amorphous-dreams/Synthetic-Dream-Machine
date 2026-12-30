# syntax=docker/dockerfile:1
#
# Multi-stage build for Lararium.
#
# Stages:
#   deps         — install workspace deps (layer-cached)
#   build        — compile the Node runtime dependency graph + Vite web surface
#   serve        — the product image: daemon + CLI + genesis + web; state and corpus arrive as mounts
#   mcp-runtime  — minimal stdio MCP server
#   browser-harness — pinned Chromium walk scripts and built custody probe
#
# Auth env vars (all optional — graceful fallback to local-dev):
#   GITHUB_CLIENT_ID      GitHub OAuth App client id (web flow for browser users)
#   GITHUB_CLIENT_SECRET  GitHub OAuth App client secret
#   NODE_ENV              development | qa | production

ARG NODE_IMAGE=node:24.24.0-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202

# Python and Node both ride Debian Bookworm in the combined serve image. Pin
# the Python image digest so a mutable tag cannot silently change its ABI.
FROM python:3.12-slim-bookworm@sha256:632b142d1919e68b62ff253ce73cec78dc0ea7ae7809f096f50e36311ac3d0b2 AS sensorium-python-seat
WORKDIR /app
COPY mempalace/pyproject.toml mempalace/README.md ./mempalace/
COPY mempalace/mempalace/ ./mempalace/mempalace/
COPY packages/lararium-sensorium/requirements-image.lock ./sensorium-requirements.lock
# The pip download cache rides a BuildKit cache mount, so a lock change refetches only the wheels that moved. The lock names
# versions but no hashes, so --require-hashes cannot stand yet (the gap rides the kina each-raise-fetches-the-world-again).
RUN --mount=type=cache,target=/root/.cache/pip,sharing=locked \
    pip install --no-deps -r sensorium-requirements.lock ./mempalace && pip check

# ---------------------------------------------------------------------------
# Stage 1: deps
# ---------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS deps

WORKDIR /app

# The exact pnpm package.json `packageManager` names; any other pnpm writes a different lock.
RUN npm install -g pnpm@12.31.0

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* tsconfig.base.json ./
COPY TiddlyWiki5/package.json                         TiddlyWiki5/
COPY packages/lararium-browser/package.json            packages/lararium-browser/
COPY packages/lares-cli/package.json                   packages/lares-cli/
COPY packages/lararium-keyhive/package.json            packages/lararium-keyhive/
COPY packages/lararium-mempalace/package.json          packages/lararium-mempalace/
COPY packages/lararium-memetic-frame/package.json  packages/lararium-memetic-frame/
COPY packages/lararium-mesh/package.json    packages/lararium-mesh/
COPY packages/lararium-sensorium/package.json           packages/lararium-sensorium/
COPY packages/lararium-tw5/package.json     packages/lararium-tw5/
COPY packages/lararium-node/package.json    packages/lararium-node/
COPY packages/lararium-web/package.json     packages/lararium-web/
# The automerge engine installs from the vendored tarball the workspace override names (third-party/automerge/README.md);
# the lock pins its integrity, so the install fetches no engine from the registry and needs no Rust toolchain.
COPY third-party/automerge/automerge-3.6.0-split-capacity.tgz third-party/automerge/

# The pnpm content-addressed store rides a BuildKit cache mount; pnpm verifies each package's integrity from the lock either way.
# --prefer-offline serves the mounted store first and the registry only for what the mount lacks.
RUN --mount=type=cache,target=/pnpm-store,sharing=locked \
    pnpm install --frozen-lockfile --prefer-offline --store-dir=/pnpm-store

# ---------------------------------------------------------------------------
# Stage 2: build
# ---------------------------------------------------------------------------
FROM deps AS build

COPY packages/ packages/
COPY TiddlyWiki5/ TiddlyWiki5/
COPY bags/       bags/
COPY genesis/    genesis/

# The source this house runs, one digest per package (house-source.ts): a standing house holds a checkout's new canon until it runs its code.
RUN node packages/lararium-node/src/house-source.ts . > house-source.json

# Build only the current Node host and its transitive workspace dependencies, then the web surface.
# The deferred mcp-runtime stays outside this target's build graph.
RUN pnpm --filter @lararium/node... build
RUN pnpm --filter @lararium/web... build
RUN pnpm --filter @lares/cli build

# ---------------------------------------------------------------------------
# Stage 3: serve — lararium-node WS server with an optional explicit Pronaos shore
#
# The image carries the built web artifact and its finite Pronaos receipt beside the
# Automerge meme-sync WebSocket. A profile must opt into the shore with the two exact
# LAR_PRONAOS_* paths; copying bytes alone never widens Node's route ownership.
# lares/ is always mounted at runtime — never baked in.
# ---------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS serve

WORKDIR /app

# The Node slim base omits Python's runtime libraries even though both images
# use Bookworm. Install the shared libraries explicitly before probing imports.
# git reads the mounted checkout's tracking: the census names a mirror file git never
# tracked as an owed commit, and the projector keeps such a file rather than delete it.
# iproute2 carries `ss`, which reads a verb socket's peer (`uds-peer`): without it every hand act's peer reads unknown.
RUN apt-get update && apt-get install -y --no-install-recommends \
      libsqlite3-0 libbz2-1.0 liblzma5 libffi8 libexpat1 libgomp1 libssl3 git iproute2 \
    && rm -rf /var/lib/apt/lists/*

# One explicit Python interpreter and installed dependency closure live beside
# Node. Python's Debian release matches Node's; scripts and vendored source
# stay in /app while every writable cache belongs beneath the house's cache class.
COPY --from=sensorium-python-seat /usr/local /usr/local
COPY --from=sensorium-python-seat /app/mempalace/mempalace ./mempalace/mempalace
COPY --from=build /app/packages/lararium-sensorium/scripts ./packages/lararium-sensorium/scripts
COPY --from=build /app/packages/lararium-sensorium/model-assets.json ./packages/lararium-sensorium/model-assets.json
ENV LARES_PYTHON=/usr/local/bin/python3 \
    PYTHONPATH=/app/mempalace \
    XDG_CACHE_HOME=/lar/cache \
    HF_HOME=/lar/cache/huggingface
RUN PYTHONPATH=/app/mempalace python3 /app/packages/lararium-sensorium/scripts/content_io.py --help >/dev/null && \
    PYTHONPATH=/app/mempalace python3 /app/packages/lararium-sensorium/scripts/trial_project.py --help >/dev/null && \
    PYTHONPATH=/app/mempalace python3 /app/packages/lararium-sensorium/scripts/trial_owned_content.py --help >/dev/null && \
    PYTHONPATH=/app/mempalace python3 /app/packages/lararium-sensorium/scripts/trial_owned_li.py --help >/dev/null && \
    PYTHONPATH=/app/mempalace python3 /app/packages/lararium-sensorium/scripts/trial_model_check.py --help >/dev/null && \
    PYTHONPATH=/app/mempalace python3 -c 'import chromadb, mempalace; from mcp.server.mcpserver import MCPServer'

COPY --from=build /app/node_modules                         ./node_modules
COPY --from=build /app/package.json                         ./package.json
COPY --from=build /app/pnpm-workspace.yaml                  ./pnpm-workspace.yaml
COPY --from=build /app/packages/lararium-mesh/node_modules ./packages/lararium-mesh/node_modules
COPY --from=build /app/packages/lararium-mesh/dist          ./packages/lararium-mesh/dist
COPY --from=build /app/packages/lararium-mesh/package.json  ./packages/lararium-mesh/package.json
COPY --from=build /app/packages/lararium-tw5/node_modules  ./packages/lararium-tw5/node_modules
COPY --from=build /app/packages/lararium-tw5/dist           ./packages/lararium-tw5/dist
COPY --from=build /app/packages/lararium-tw5/package.json   ./packages/lararium-tw5/package.json
COPY --from=build /app/packages/lararium-keyhive/node_modules ./packages/lararium-keyhive/node_modules
COPY --from=build /app/packages/lararium-keyhive/dist       ./packages/lararium-keyhive/dist
COPY --from=build /app/packages/lararium-keyhive/package.json ./packages/lararium-keyhive/package.json
COPY --from=build /app/packages/lararium-mempalace/node_modules ./packages/lararium-mempalace/node_modules
COPY --from=build /app/packages/lararium-mempalace/dist     ./packages/lararium-mempalace/dist
COPY --from=build /app/packages/lararium-mempalace/package.json ./packages/lararium-mempalace/package.json
COPY --from=build /app/packages/lararium-node/node_modules ./packages/lararium-node/node_modules
COPY --from=build /app/packages/lararium-node/dist          ./packages/lararium-node/dist
COPY --from=build /app/packages/lararium-node/package.json  ./packages/lararium-node/package.json
COPY --from=build /app/packages/lararium-sensorium/node_modules ./packages/lararium-sensorium/node_modules
COPY --from=build /app/packages/lararium-sensorium/dist    ./packages/lararium-sensorium/dist
COPY --from=build /app/packages/lararium-sensorium/package.json ./packages/lararium-sensorium/package.json
COPY --from=build /app/packages/lararium-web/dist           ./packages/lararium-web/dist
COPY --from=build /app/packages/lararium-web/public         ./packages/lararium-web/public
COPY --from=build /app/.pronaos-build/pronaos-artifact.json ./pronaos-build/pronaos-artifact.json
COPY --from=build /app/genesis                             ./genesis
COPY --from=build /app/house-source.json                   ./house-source.json
# THE CANON RIDES BESIDE THE CODE, packed in git one commit deep, so a house with no checkout and no peer opens every page.
# The mount hands this step the pages; the layer keeps the pack alone.
COPY tools/canon-shelf.sh /tmp/canon-shelf.sh
RUN --mount=type=bind,from=build,source=/app/bags,target=/src/bags sh /tmp/canon-shelf.sh /src /app/canon && rm /tmp/canon-shelf.sh

# THE CLI RIDES THE IMAGE. A host-installed CLI would resolve HOST paths; this one shares the daemon's /tmp
# (the UDS rendezvous), uid and environment when reached through `docker compose exec`.
COPY --from=build /app/packages/lararium-memetic-frame/node_modules ./packages/lararium-memetic-frame/node_modules
COPY --from=build /app/packages/lararium-memetic-frame/dist         ./packages/lararium-memetic-frame/dist
COPY --from=build /app/packages/lararium-memetic-frame/package.json ./packages/lararium-memetic-frame/package.json
COPY --from=build /app/packages/lares-cli/node_modules      ./packages/lares-cli/node_modules
COPY --from=build /app/packages/lares-cli/dist              ./packages/lares-cli/dist
COPY --from=build /app/packages/lares-cli/bin               ./packages/lares-cli/bin
COPY --from=build /app/packages/lares-cli/package.json      ./packages/lares-cli/package.json
# `lares` STANDS ON PATH. Every caller inside (the pool pre-commit hook, an operator's exec shell, a sitting) types `lares`;
# the link lays here, while root, to the one CLI the image carries. Node resolves the link to its real file, so the CLI
# reads its own tree under this image's node; LAR_ROOT=/lar below keeps it acting directly, never through the host bridge.
RUN ln -s /app/packages/lares-cli/bin/lares.mjs /usr/local/bin/lares

# THE HOUSE ROOT AND THE CORPUS (the deployment contract; docker-compose.surface.yml wires them):
#   /lar        the house root (LAR_ROOT). Its hearth (vessel homes AND custody keys), sensoriums, faces, realms (the
#               library realm among them) and config bind from the host's one house root; its cache and run stay inside the
#               container. Never in a layer.
#   /workspace  the editable corpus — the public canon source the floor cuts, and the working mirrors beside it.
# The image declares the bound classes and the corpus so an unmounted run lands in an anonymous volume, never in the
# image layers. Created and chowned BEFORE the VOLUME lines: an anonymous volume copies its mount point's ownership
# from the image, so an unmounted run reads node:node here, never root-owned. The cache and run classes stand sticky
# and world-writable for whatever uid the compose `user:` names. The harness composes root their scratch vessels at
# /state (`LAR_ROOT=/state`), so that mount point stands node-owned for their named volumes too.
# Any uid crosses /lar to its bound classes: a script above makes the root private to its own uid, and compose may name
# another (LARES_UID), so the mode stands stated here.
# THE PŪLAMA'S SOCKET DIRECTORY (/pulama/socket) rides a named volume the vessel and the pūlama share, bound to no host
# path (docker-compose.surface.yml). A fresh named volume copies its mount point's owner and mode from the image at its
# first mount, so the image stands it node-owned and sticky, world-writable: the runtime uid compose names (LARES_UID)
# makes its socket there whichever uid that is, and the socket file's own 0600 under that uid gates every dial.
# THE PŪLAMA'S DEVICE DIRECTORY (/pulama/device) rides a named volume the pūlama alone mounts: a hoʻāla lei's device key rests
# there (packages/lararium-node/src/pulama-hoala.ts), each file 0600 under the keeper's uid. It stands node-owned and sticky,
# world-writable, for the same first-mount reason as the socket directory; no vessel and no host path reaches it.
RUN mkdir -p /lar/hearth /lar/sensoriums /lar/config /lar/cache /lar/run /state /workspace /pulama/socket /pulama/device \
 && chown node:node /lar /lar/hearth /lar/sensoriums /lar/config /state /workspace /pulama/socket /pulama/device \
 && chmod 0755 /lar /lar/hearth /lar/sensoriums /lar/config /state /workspace \
 && chmod 1777 /lar/cache /lar/run /pulama/socket /pulama/device
VOLUME /lar/hearth
VOLUME /lar/sensoriums
VOLUME /lar/config
VOLUME /workspace

ENV NODE_ENV=production
# EXPLICIT ROOTS. LAR_ROOT names the house root every house-state resolver reads (an unnamed root refuses);
# LAR_BAGS names the canon source a seeding reads and canon writes back to.
ENV LAR_ROOT=/lar \
    LAR_BAGS=/workspace/bags \
    LAR_WIKIS=/workspace/wikis \
    LAR_GENESIS=/app/genesis
# A HOME for an arbitrary runtime uid (`user:` in compose) with no passwd entry.
# Chroma's MiniLM cache derives from HOME rather than XDG_CACHE_HOME; keeping HOME in the house's cache class keeps
# model bytes across a container restart, and a recreate fetches them again.
ENV HOME=/lar/cache
# THE HOST HOLDS THE ENGINE. The daemon runs as this container's main process, so the CLI inside reports a
# standing verdict and never stops or spawns a daemon; the host shim restarts the container.
ENV LAR_ENGINE=host
# THE VESSEL NAMES ITSELF. A host `lares` with no LAR_ROOT forwards vessel verbs to tools/lares-container.sh; this
# marker (beside LAR_ROOT) keeps the CLI inside from ever forwarding to itself; /.dockerenv cannot, since a CI job or
# a devcontainer driving docker stands in a container and is a host.
ENV LARES_VESSEL_IMAGE=1
# Peer port — single surface: WS /ws + GET /api/health
ENV LAR_PORT=4321
# Auth env vars — set via docker compose or -e flags
# GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET are optional
# gh CLI is NOT available in the container; server falls back to local-dev receipt
# when neither gh CLI nor GitHub OAuth env vars are present

EXPOSE 4321

# THE ONE-HOLDER LAW rides the store itself. The store takes a claim at /lar/hearth/vessel/.holder (a socket on the
# hearth mount) before it opens, so a second holder on the same hearth refuses with StoreHeld whichever container,
# namespace or entrypoint it came through. The image wraps nothing: `docker run --entrypoint node` meets the
# same refusal as the default entrypoint. Exec'd CLI calls share the holder's container.

# NON-ROOT. The uid/gid come from the environment at RUN time (compose `user: "${LARES_UID}:${LARES_GID}"`),
# so the bind-mounted house classes and /workspace stay editable by the host operator. Nothing here pins one.
USER node

# THE IMAGE NAMES THE REVISION IT WAS BUILT AT, so `tools/lares-container.sh up` can warn when the image lags the checkout.
# Last in the stage: a new revision rebuilds this layer alone.
ARG GIT_REV=unknown
LABEL org.opencontainers.image.revision=$GIT_REV
# THE PŪLAMA'S CODE CLOSURE (tools/pulama-closure.mjs, computed by the host shim's build over the archived tree): the
# pūlama runs this same image, so the shim compares this digest, not the image id, before it re-stands a lit pūlama.
ARG PULAMA_CLOSURE=
LABEL lares.pulama.closure="$PULAMA_CLOSURE"

# The daemon's flags (`--root /x` and `--root=/x` read alike; main.js and the CLI refuse a flag nobody reads).
ENTRYPOINT ["node", "packages/lararium-node/dist/src/main.js"]
CMD ["--root", "/workspace", "--genesis", "/app/genesis"]

# Bounded custody witness. This stdlib-only trial seat is separate from the
# product holder until the pinned Python/MemPalace dependency closure lands.
FROM python:3.12-slim@sha256:df5f432ededef71dda688441d1e57f631b2427541ac6cce5cf65da41745d3f76 AS sensorium-trial
WORKDIR /app/packages/lararium-sensorium/scripts
COPY packages/lararium-sensorium/scripts/trial_inventory.py ./
COPY packages/lararium-sensorium/scripts/trial_intake.py ./
RUN mkdir -p /handoff /state
USER 65532:65532
ENTRYPOINT ["python", "trial_intake.py"]

# The disposable QA runner owns the exact walk bytes it executes. The official
# image supplies Chromium; npm installs only the pinned client these walks import.
FROM mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199 AS browser-harness
WORKDIR /app
RUN printf '{"private":true,"type":"module"}\n' > package.json
RUN npm install --no-save --no-package-lock --ignore-scripts playwright@1.66.1
COPY tools/browser-ci-smoke.mjs tools/browser-ci-join.mjs ./tools/
COPY packages/lararium-web/tests/live-wiki.mjs ./packages/lararium-web/tests/
COPY --from=build /app/packages/lararium-node/dist/probes/browser-test-custody.js ./packages/lararium-node/dist/probes/browser-test-custody.js
