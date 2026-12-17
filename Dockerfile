# Même version que `packageManager` dans les package.json.
FROM ghcr.io/pnpm/pnpm:12.26.0@sha256:a786cedd8eb12b4952d107fc1fd803b1f5dbd09bbe6b3ff324bdbabcb582e842 AS pnpm


FROM node:22-bookworm-slim@sha256:4b150b48b4116e2a22f2c39cc27025fbf4f153e2078fd3b14d159fdb5c7279da AS client-build

COPY --from=pnpm /opt/pnpm /opt/pnpm
RUN ln -s /opt/pnpm/pnpm /usr/local/bin/pnpm

WORKDIR /build/client

COPY client/package.json client/pnpm-lock.yaml client/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY client/ ./
RUN pnpm build


FROM node:22-bookworm-slim@sha256:4b150b48b4116e2a22f2c39cc27025fbf4f153e2078fd3b14d159fdb5c7279da AS backend-deps

COPY --from=pnpm /opt/pnpm /opt/pnpm
RUN ln -s /opt/pnpm/pnpm /usr/local/bin/pnpm

WORKDIR /build/backend

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
      g++ \
      libcairo2-dev \
      libgif-dev \
      libjpeg-dev \
      libpango1.0-dev \
      make \
      python3 \
    && rm -rf /var/lib/apt/lists/*

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile \
    && node -e "require('express-mysql-session')"


FROM node:22-bookworm-slim@sha256:4b150b48b4116e2a22f2c39cc27025fbf4f153e2078fd3b14d159fdb5c7279da AS runtime

ENV NODE_ENV=production

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
      libcairo2 \
      libgif7 \
      libjpeg62-turbo \
      libpango-1.0-0 \
      libpangocairo-1.0-0 \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /app/projects \
    && chown -R node:node /app

COPY --from=backend-deps --chown=node:node /build/backend/node_modules ./node_modules
COPY --from=client-build --chown=node:node /build/client/build ./client/build

COPY --chown=node:node server.js config.js db.js ./
COPY --chown=node:node api ./api
COPY --chown=node:node middleware ./middleware
COPY --chown=node:node utils ./utils
COPY --chown=node:node fonts ./fonts
COPY --chown=node:node services ./services

USER node

VOLUME ["/app/projects"]
EXPOSE 3000

CMD ["node", "server.js"]
