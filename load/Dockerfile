# PA05-T08 load test image. Build context is load/ only, so the image holds
# the two script files and nothing else from the repo (no source, no .env).
#   docker build -t leetkob-load load
#   docker run --rm -e LOAD_BASE_URL -e LOAD_PASSWORD leetkob-load
# The container needs only the network: no volume, no database access.
FROM node:24.22.3-bookworm-slim

WORKDIR /load
COPY lib.mjs run.mjs ./

USER node
ENTRYPOINT ["node", "/load/run.mjs"]
