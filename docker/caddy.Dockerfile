FROM node:24-bookworm-slim AS web-build

WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci --ignore-scripts
COPY web ./
RUN npm run build

FROM caddy:2.10-alpine

COPY --from=web-build /web/dist /srv/web
