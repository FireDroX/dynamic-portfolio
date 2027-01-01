# Même version que `packageManager` dans les package.json.
FROM ghcr.io/pnpm/pnpm:12.31.0@sha256:e995993dd0438c025b50b4aa23206755956c391793a3ee3ad84afe34e843a881 AS pnpm


FROM node:22-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS client-build

COPY --from=pnpm /opt/pnpm /opt/pnpm
RUN ln -s /opt/pnpm/pnpm /usr/local/bin/pnpm

WORKDIR /build/client

COPY client/package.json client/pnpm-lock.yaml client/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY client/ ./
RUN pnpm build


FROM node:22-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS backend-deps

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


FROM node:22-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS runtime

ENV NODE_ENV=production

WORKDIR /app

# npm n'est pas utilisé ici (dépendances déjà installées, `node server.js`) :
# le retirer évite ses failles dans l'image publiée.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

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
